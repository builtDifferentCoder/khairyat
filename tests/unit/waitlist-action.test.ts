import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const insert = vi.fn();
const from = vi.fn(() => ({ insert }));
const createClient = vi.fn(() => ({ from }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => createClient() }));

const { joinWaitlist } = await import("@/app/actions/waitlist");
const { DUPLICATE_MESSAGE, TRY_AGAIN_MESSAGE } = await import("@/lib/waitlist-schema");

function form(overrides: Record<string, string> = {}) {
  const fd = new FormData();
  const fields = {
    name: "Ayesha Khan",
    email: "Ayesha@example.com",
    whatsapp: "0300 1234567",
    country: "Pakistan",
    city: "Lahore",
    ...overrides,
  };
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

const idle = { status: "idle" } as const;

describe("joinWaitlist server action", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key");
    vi.stubEnv("SUPABASE_SERVICE_KEY", "");
    vi.stubEnv("WAITLIST_FAKE_STORE", "");
    insert.mockReset().mockResolvedValue({ error: null });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("saves a valid sign-up with the phone in E.164 and the email lowercased", async () => {
    const state = await joinWaitlist(idle, form());
    expect(state).toEqual({ status: "success" });
    expect(from).toHaveBeenCalledWith("waitlist");
    expect(insert).toHaveBeenCalledWith({
      name: "Ayesha Khan",
      email: "ayesha@example.com",
      whatsapp_number: "+923001234567",
      payer_country: "Pakistan",
      parent_city: "Lahore",
    });
  });

  it("returns field errors and the submitted values when invalid, without saving", async () => {
    const state = await joinWaitlist(idle, form({ email: "not-an-email" }));
    expect(state.status).toBe("invalid");
    if (state.status === "invalid") {
      expect(state.errors.email).toBeDefined();
      expect(state.values.name).toBe("Ayesha Khan");
    }
    expect(insert).not.toHaveBeenCalled();
  });

  it("rejects a phone number that isn't valid for the country", async () => {
    const state = await joinWaitlist(idle, form({ whatsapp: "0300 12" }));
    expect(state.status).toBe("invalid");
    expect(insert).not.toHaveBeenCalled();
  });

  it("shows a friendly message for a duplicate email", async () => {
    insert.mockResolvedValue({ error: { code: "23505", message: "duplicate key" } });
    const state = await joinWaitlist(idle, form());
    expect(state).toMatchObject({ status: "duplicate", message: DUPLICATE_MESSAGE });
  });

  it("shows 'try again later' when Supabase fails", async () => {
    insert.mockResolvedValue({ error: { code: "500", message: "boom" } });
    expect(await joinWaitlist(idle, form())).toMatchObject({ status: "error", message: TRY_AGAIN_MESSAGE });
    insert.mockRejectedValue(new Error("network down"));
    expect(await joinWaitlist(idle, form())).toMatchObject({ status: "error", message: TRY_AGAIN_MESSAGE });
  });

  it("accepts SUPABASE_SERVICE_KEY as an alias for the service role key", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_KEY", "alias-key");
    expect(await joinWaitlist(idle, form())).toEqual({ status: "success" });
    expect(insert).toHaveBeenCalled();
  });

  it("does not crash when the Supabase env vars are missing, and logs a warning", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const state = await joinWaitlist(idle, form());
    expect(state).toMatchObject({ status: "error", message: TRY_AGAIN_MESSAGE });
    expect(console.warn).toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it("silently ignores bots that fill the honeypot", async () => {
    const state = await joinWaitlist(idle, form({ company: "Spam Inc" }));
    expect(state).toEqual({ status: "success" });
    expect(insert).not.toHaveBeenCalled();
  });
});
