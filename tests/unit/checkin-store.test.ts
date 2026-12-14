// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { createAppStore } from "@/lib/checkin/store";

it("reads an account profile before the optional shared phone column has been added", async () => {
  const profile = { user_id: "account", display_name: "Alex", timezone: "Europe/London", checkin_time: "09:00",
    reminder_after_minutes: 75, alert_after_minutes: 120, paused_until: null };
  const columns: string[] = [];
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const selection = url.searchParams.get("select") ?? "";
    columns.push(selection);
    expect(url.searchParams.get("user_id")).toBe("eq.account");
    expect(url.searchParams.get("deleted_at")).toBe("is.null");
    return selection.includes("shared_phone")
      ? Response.json({ code: "42703", message: "column profiles.shared_phone does not exist" }, { status: 400 })
      : Response.json([profile]);
  });
  const db = createClient("https://supabase.example.test", "fixture-key", {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch },
  });

  await expect(createAppStore(db, profile.user_id, new Date()).profile()).resolves.toEqual(profile);
  expect(columns).toEqual([
    expect.stringContaining("shared_phone"),
    "user_id,display_name,timezone,checkin_time,reminder_after_minutes,alert_after_minutes,paused_until",
  ]);
});
