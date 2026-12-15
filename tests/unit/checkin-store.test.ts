// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { createAppStore } from "@/lib/checkin/store";

it("limits shared profile reads to check-in fields without username or secrets", async () => {
  const profile = { user_id: "account", display_name: "Alex", timezone: "Europe/London", checkin_time: "09:00",
    reminder_after_minutes: 75, alert_after_minutes: 120, paused_until: null };
  const columns: string[] = [];
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const selection = url.searchParams.get("select") ?? "";
    columns.push(selection);
    expect(url.searchParams.get("user_id")).toBe("eq.account");
    expect(url.searchParams.get("deleted_at")).toBe("is.null");
    return Response.json([profile]);
  });
  const db = createClient("https://supabase.example.test", "fixture-key", {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch },
  });

  await expect(createAppStore(db, profile.user_id, new Date()).profile()).resolves.toEqual(profile);
  expect(columns).toEqual([
    "user_id,display_name,timezone,checkin_time,reminder_after_minutes,alert_after_minutes,paused_until,shared_phone,setup_pending,current_streak,best_streak,streak_updated_on",
  ]);
});
