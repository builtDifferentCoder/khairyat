import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildNewAccount } from "@/lib/dashboard/account";
import { createMemoryStore } from "@/lib/dashboard/memory-store";
import type { Session } from "@/lib/auth/session";

// Server Actions with the session mocked: no Supabase, no Next request.

const redirect = vi.fn((args: unknown) => {
  throw Object.assign(new Error("NEXT_REDIRECT"), { args });
});
vi.mock("@/i18n/navigation", () => ({ redirect: (a: unknown) => redirect(a) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));

let session: Session | null = null;
vi.mock("@/lib/auth/session", () => ({ getSession: async () => session }));

const actions = await import("@/app/actions/dashboard");

const now = new Date("2026-12-02T10:30:00Z");
const idle = { status: "idle" } as const;

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

async function signIn(): Promise<Session> {
  const user = { id: randomUUID(), email: "ayesha@example.com" };
  const store = createMemoryStore(user, now);
  await store.createAccount(buildNewAccount(user, "PK", now));
  session = { user, store, now, signOut: vi.fn(async () => {}) };
  return session;
}

describe("dashboard server actions", () => {
  beforeEach(() => {
    redirect.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    session = null;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("send signed-out visitors to /login and change nothing", async () => {
    await expect(actions.choosePlan(idle, form({ plan: "basic" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith({ href: "/login", locale: "en" });
  });

  it("save for the signed-in user", async () => {
    const s = await signIn();
    expect(await actions.choosePlan(idle, form({ plan: "family" }))).toMatchObject({ status: "saved" });
    expect((await s.store.getAccount())?.plan).toBe("family");
  });

  it("redirects a verified admin before a stale customer form can delete their account", async () => {
    const s = await signIn();
    vi.stubEnv("ADMIN_EMAILS", s.user.email);
    s.user.emailVerified = true;
    const deleteAccount = vi.spyOn(s.store, "deleteAccount");

    await expect(actions.deleteAccount(idle, form({ confirm: s.user.email }))).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith({ href: "/admin", locale: "en" });
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it("stay on onboarding step 3 after adding a contact there", async () => {
    const s = await signIn();
    await actions.choosePlan(idle, form({ plan: "basic" }));
    await actions.addParent(
      idle,
      form({ name: "Ammi", whatsapp: "03001234567", language: "ur", timezone: "Asia/Karachi", checkin_time: "09:00" }),
    );
    const [p] = await s.store.listParents();
    await expect(
      actions.addContact(idle, form({ parentId: p.id, name: "Sara", whatsapp: "+447911123456", email: "", onboarding: "1" })),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith({
      href: { pathname: "/dashboard", query: { setup: "contacts" } },
      locale: "en",
    });
  });

  it("delete my account: refuses a wrong confirmation", async () => {
    const s = await signIn();
    const deleteAccount = vi.spyOn(s.store, "deleteAccount");
    const state = await actions.deleteAccount({ status: "idle" }, form({ confirm: "someone@example.com" }));
    expect(state).toMatchObject({ status: "error", problem: "confirm" });
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it("delete my account: deletes everything, signs out and shows the confirmation", async () => {
    const s = await signIn();
    await actions.choosePlan(idle, form({ plan: "basic" }));
    const deleteAccount = vi.spyOn(s.store, "deleteAccount");
    await expect(actions.deleteAccount({ status: "idle" }, form({ confirm: " Ayesha@example.com " }))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(deleteAccount).toHaveBeenCalledOnce();
    expect(s.signOut).toHaveBeenCalledOnce();
    expect(await s.store.getAccount()).toBeNull();
    expect(redirect).toHaveBeenLastCalledWith({ href: { pathname: "/login", query: { status: "deleted" } }, locale: "en" });
  });

  it("delete my account: a failure keeps the user signed in with a message", async () => {
    const s = await signIn();
    vi.spyOn(s.store, "deleteAccount").mockRejectedValueOnce(new Error("db down"));
    const state = await actions.deleteAccount({ status: "idle" }, form({ confirm: "ayesha@example.com" }));
    expect(state).toMatchObject({ status: "error", problem: "save" });
    expect(s.signOut).not.toHaveBeenCalled();
  });
});
