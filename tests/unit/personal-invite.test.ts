// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { acceptPersonal, rememberPersonal } from "@/app/actions/invites";
import { issueShare } from "@/lib/checkin/share-code";

const mock = vi.hoisted(() => ({ rpc: vi.fn(), lookup: vi.fn(), remove: vi.fn(), get: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: mock.get, delete: mock.remove }),
}));
vi.mock("@/lib/checkin/session", () => ({
  requireProfile: async () => ({ test: false, session: { user: { id: "viewer" } } }),
}));
vi.mock("@/lib/checkin/inbox", () => ({ testTokens: new Map() }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseAdminClient: () => ({
    rpc: mock.rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mock.lookup }) }) }),
  }),
}));

const code = "7Kp2vQ9a";
const person = "475ba7d6-a309-4400-ae2d-451fcb726a62";
let token: string;
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("ALERT_SIGNING_SECRET", "fixture");
  token = issueShare(code, "owner", Date.now());
  mock.get.mockReturnValue({ value: token });
  mock.lookup.mockResolvedValue({ data: { user_id: "owner" } });
  mock.rpc.mockResolvedValueOnce({ data: 1 });
});
afterEach(() => vi.unstubAllEnvs());

it("moves the sign-in handoff into the viewer's Inbox without storing a bearer token", async () => {
  mock.rpc.mockResolvedValueOnce({data:true});
  expect(await rememberPersonal()).toBe(true);
  expect(mock.rpc).toHaveBeenLastCalledWith("khairyat_save_link", {
    p_viewer:"viewer", p_code:code, p_day:Number(token.split("~")[1]),
    p_hash:expect.stringMatching(/^[a-f0-9]{64}$/), p_expiry:expect.any(String),
  });
  expect(mock.remove).toHaveBeenCalledWith("khairyat-personal");
});

it("won't save a forged link or clear the genuine handoff", async () => {
  expect(await rememberPersonal(issueShare(code,"other",Date.now()))).toBe(false);
  expect(mock.rpc).toHaveBeenCalledTimes(1);
  expect(mock.remove).not.toHaveBeenCalled();
});

it("validates the signed URL but sends just the lookup code and session identity to SQL", async () => {
  mock.rpc.mockResolvedValueOnce({ data: person });
  expect(await acceptPersonal(token)).toBe(person);
  expect(mock.rpc).toHaveBeenLastCalledWith("khairyat_accept_link", { p_viewer: "viewer", p_code: code });
  expect(mock.remove).toHaveBeenCalledWith("khairyat-personal");
});

it("keeps the invite for retry after a database error", async () => {
  mock.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501" } });
  expect(await acceptPersonal(token)).toBe("unavailable");
  expect(mock.remove).not.toHaveBeenCalled();
});

it("rejects the old link after rotation without creating a connection", async () => {
  mock.lookup.mockResolvedValue({ data: null });
  expect(await acceptPersonal(token)).toBe("invalid");
  expect(mock.rpc).toHaveBeenCalledTimes(1);
});
