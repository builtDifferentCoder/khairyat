// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { alertEmail } from "@/app/actions/alert-email";

const { context, connection, client, send } = vi.hoisted(() => ({
  context: vi.fn(), connection: vi.fn(), client: vi.fn(), send: vi.fn(),
}));
vi.mock("@/lib/checkin/store", () => ({ getAppContext: context }));
vi.mock("@/lib/notifications/public-links", () => ({ getConnectionInvite: connection }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: client }));
vi.mock("@/lib/notifications/email", () => ({ resendChannel: () => ({ send }) }));

const person = "375ba7d6-a309-4400-ae2d-451fcb726a62";
const email = "alerts@example.test";
const submit = (address: string, code = "") => {
  const data = new FormData();
  data.set("email", address);
  data.set("code", code);
  return alertEmail(person, "idle", data);
};
let preference: Record<string, string | null>;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ALERT_SIGNING_SECRET", "fixture-only");
  vi.stubEnv("RESEND_API_KEY", "fixture-only");
  preference = {};
  context.mockResolvedValue({ session: { user: { id: "viewer" } } });
  client.mockReturnValue({
    rpc: async () => ({ data: 1 }),
    from(table: string) {
      let patch = {};
      let matches = true;
      const query = {
        select: () => query,
        eq(key: string, value: string) {
          if (key === "code_hash") matches &&= preference.code_hash === value;
          return query;
        },
        gt(key: string, value: string) {
          matches &&= String(preference[key]) > value;
          return query;
        },
        update(value: object) { patch = value; return query; },
        single() { return query.maybeSingle(); },
        maybeSingle() {
          if (table === "people") return { data: { contact_user_id: "viewer", email: "original@example.test" } };
          if (!matches) return { data: null };
          Object.assign(preference, patch);
          return { data: { person_id: person } };
        },
      };
      return query;
    },
  });
});
afterEach(() => vi.unstubAllEnvs());

it("binds a single-use code to the address and stores no unverified email", async () => {
  expect(await submit(email)).toBe("code");
  const pin = send.mock.calls[0][1].body.match(/[0-9]{6}/)[0];
  expect(JSON.stringify(preference)).not.toContain(email);
  expect(await submit("another@example.test", pin)).toBe("wrong");
  expect(await submit(email, pin)).toBe("saved");
  expect(preference.email).toBe(email);
  expect(await submit(email, pin)).toBe("wrong");
});

it("rejects unrelated accounts even with a valid person ID", async () => {
  context.mockResolvedValue({ session: { user: { id: "outsider" } } });
  expect(await submit(email)).toBe("error");
  expect(send).not.toHaveBeenCalled();
});

it("accepts a confirmed invitation address only for the corresponding connection", async () => {
  context.mockResolvedValue(null);
  connection.mockResolvedValue({ person: { id: person } });
  expect(await submit("original@example.test")).toBe("saved");
  expect(send).not.toHaveBeenCalled();
});
