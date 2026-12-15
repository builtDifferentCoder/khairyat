// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { submitAccount } from "@/app/actions/accounts";
import { generateKey, hashKey, matchesKey } from "@/lib/auth/keys";

const mock = vi.hoisted(() => ({
  db: vi.fn(), signInWithPassword: vi.fn(), getUserById: vi.fn(), updateUserById: vi.fn(),
  createUser: vi.fn(), deleteUser: vi.fn(), getSession: vi.fn(), owner: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "example.test" }) }));
vi.mock("@/lib/auth/session", () => ({ getSession: mock.getSession }));
vi.mock("@/lib/auth/owner", () => ({ ownerAccount: mock.owner }));
vi.mock("@/lib/club/data", () => ({ recordClubSignIn: async () => {} }));
vi.mock("@/lib/supabase/config", () => ({ supabasePublicEnv: () => ({ url: "https://example.test", anonKey: "test" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseAdminClient: mock.db,
  createSupabaseServerClient: async () => ({ auth: { signInWithPassword: mock.signInWithPassword, signOut: vi.fn() } }),
}));

let user: string | null;
let digest: string | null;
let changing: boolean;
const password = "A fresh sunrise!";
const form = (mode: string, recovery = "") => {
  const body = new FormData();
  for (const [key, value] of Object.entries({ mode, username: "SUNNYHAMZA", name: "Hamza", zone: "Asia/Karachi", password, recovery })) {
    body.set(key, value);
  }
  return body;
};

beforeEach(() => {
  user = digest = null;
  changing = false;
  mock.getSession.mockResolvedValue(null);
  mock.createUser.mockImplementation(async ({ id }) => ({ data: { user: { id } } }));
  mock.getUserById.mockImplementation(async id => ({ data: { user: { email: id + "@users.khairyat.invalid" } } }));
  mock.signInWithPassword.mockImplementation(async () => ({ data: { user: { id: user } } }));
  mock.updateUserById.mockResolvedValue({ error: null });
  mock.db.mockReturnValue({
    rpc: async () => ({ data: 1 }),
    auth: { admin: mock },
    from(table: string) {
      const filter = new Map<string, unknown>();
      let values: Record<string, unknown> | undefined;
      return {
        eq(column: string, value: unknown) { filter.set(column, value); return this; },
        select() { return this; },
        insert(row: { user_id: string; key_hash: string }) {
          if (table === "profiles") user = row.user_id;
          else digest = row.key_hash;
          return { error: null };
        },
        update(changes: Record<string, unknown>) { values = changes; return this; },
        async maybeSingle() {
          if (table === "profiles") return { data: user && filter.get("username") === "sunnyhamza" ? { user_id: user } : null };
          if (filter.get("changing") !== changing || (values && filter.get("key_hash") !== digest)) return { data: null };
          if (values) changing = true;
          return { data: { key_hash: digest, user_id: user } };
        },
        async single() {
          expect(changing).toBe(true);
          changing = false;
          digest = String(values?.key_hash);
          return { error: null };
        },
      };
    },
  });
});
afterEach(() => vi.clearAllMocks());

it("cleans up a failed signup and explains a disabled provider without disclosing account existence", async () => {
  mock.signInWithPassword.mockResolvedValue({ error: { code: "email_provider_disabled" } });
  expect(await submitAccount(form("signup"))).toEqual({ problem: "provider" });
  expect(mock.deleteUser).toHaveBeenCalledWith(user);
  expect(await submitAccount(form("login"))).toEqual({ problem: "provider" });
  const missing = form("login");
  missing.set("username", "nobody");
  expect(await submitAccount(missing)).toEqual({ problem: "provider" });
});

it("creates a confirmed UUID address internally and sends no address, password or hash to the owner", async () => {
  const result = await submitAccount(form("signup"));
  expect(mock.createUser).toHaveBeenCalledWith({ id: user, email: user + "@users.khairyat.invalid", email_confirm: true, password });
  expect(result).toEqual({ username: "sunnyhamza", next: "/setup/time", key: expect.stringMatching(/^KHR-/) });
  expect(JSON.stringify(result)).not.toMatch(/@users|sunrise|\$2[aby]/);
  expect(await matchesKey("key" in result ? result.key! : "", digest!)).toBe(true);
  expect(await submitAccount(form("login"))).toEqual({ next: "/today" });
});

it("reports the same error for missing usernames and incorrect passwords", async () => {
  const missing = await submitAccount(form("login"));
  user = "fixture";
  mock.signInWithPassword.mockResolvedValue({ error: { message: "private" } });
  expect(missing).toEqual({ problem: "wrong" });
  expect(await submitAccount(form("login"))).toEqual(missing);
});

it("rotates a recovery key and rejects replay before changing a password again", async () => {
  user = "fixture";
  const prior = generateKey();
  digest = await hashKey(prior);
  const result = await submitAccount(form("recover", prior));
  expect(result).toMatchObject({ next: "/login", key: expect.stringMatching(/^KHR-/) });
  expect(await submitAccount(form("recover", prior))).toEqual({ problem: "badKey" });
  expect(mock.updateUserById).toHaveBeenCalledTimes(1);
  expect(mock.updateUserById).toHaveBeenCalledWith(user, { password });
});

it("rejects unauthenticated Google completion and settings changes", async () => {
  for (const mode of ["google", "add", "rotate"]) expect(await submitAccount(form(mode))).toEqual({ problem: "unavailable" });
  expect(mock.updateUserById).not.toHaveBeenCalled();
});
