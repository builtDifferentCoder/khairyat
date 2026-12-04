import { describe, expect, it } from "vitest";
import { isAdminEmail } from "@/lib/admin/access";
import { waitlistCsvRow } from "@/lib/admin/csv";
import { createPilotFixture } from "@/lib/admin/test-fixture";
import { healthResponse, healthyHeartbeat } from "@/lib/monitoring/health";
import { scrubEvent } from "@/lib/monitoring/scrub";
import { manualEnabled, metaConfig, simulatorAllowed } from "@/lib/whatsapp/config";
import { tick } from "@/lib/whatsapp/engine";
import { MINUTE } from "@/lib/whatsapp/escalation";
import { recordManualReply, whatsappLink } from "@/lib/whatsapp/manual";

describe("admin access and export", () => {
  it("matches only complete, case-insensitive email addresses from the allowlist", () => {
    const list = " owner@example.test, SECOND@example.test\n  third@example.test ";
    expect(isAdminEmail(" Owner@Example.Test ", list)).toBe(true);
    expect(isAdminEmail("second@example.test", list)).toBe(true);
    for (const email of [null, "", "owner@example.test.attacker.test", "xowner@example.test"]) expect(isAdminEmail(email, list)).toBe(false);
    expect(isAdminEmail("owner@example.test", "")).toBe(false);
  });

  it("quotes cells and neutralizes spreadsheet formulas, including after leading whitespace", () => {
    const row = waitlistCsvRow({ id: "1", name: 'Sara, "Sam"', email: "sara@example.test", whatsapp_number: "+12025550101", payer_country: "GB", parent_city: "  =1+1", created_at: "2026-12-02" });
    expect(row).toBe('"Sara, ""Sam""","sara@example.test","\'+12025550101","GB","\'  =1+1","2026-12-02"\r\n');
  });
});

describe("manual mode", () => {
  it("enables pilot delivery in production while keeping Meta and the mock out", () => {
    const env = { NODE_ENV: "production", VERCEL: "1", WHATSAPP_MODE: "manual", ACK_SIGNING_SECRET: "test" };
    expect(manualEnabled(env)).toBe(true);
    expect(manualEnabled({ ...env, ACK_SIGNING_SECRET: "" })).toBe(false);
    expect(metaConfig(env)).toBeNull();
    expect(simulatorAllowed(env)).toBe(false);
  });

  it("queues without marking sent and uses the normal reply handler to cancel the next alert", async () => {
    const { engine, now } = await createPilotFixture();
    const queue = engine.manual!;
    const [message] = await queue.list(now.toISOString());
    expect(message).toMatchObject({ name: "Mom", kind: "checkin", language: "en" });
    expect(message.text).toContain("Reply 1 if you're fine, or 2 if you need help.");
    expect(new URL(whatsappLink(message.phone, message.text)).searchParams.get("text")).toBe(message.text);
    expect(await recordManualReply(engine, message.checkinId, "fine", now)).toBe(false);
    expect(await queue.markSent(message.id, now.toISOString())).toBe(true);
    expect(await queue.markSent(message.id, now.toISOString())).toBe(false);
    expect(await recordManualReply(engine, message.checkinId, "none", now)).toBe(true);
    const reminder = new Date(+now + 120 * MINUTE);
    await tick(engine, reminder);
    expect((await queue.list(reminder.toISOString())).map((item) => item.kind)).toEqual(["reminder"]);
    expect(await recordManualReply(engine, message.checkinId, "fine", reminder)).toBe(true);
    expect(await recordManualReply(engine, message.checkinId, "fine", new Date(+reminder + MINUTE))).toBe(false);
    const later = new Date(+now + 300 * MINUTE);
    await tick(engine, later);
    expect((await queue.list(later.toISOString())).map((item) => item.kind)).toEqual(["thanks"]);
  });

  it("queues a contact message with an acknowledgement link immediately for Need help", async () => {
    const { engine, now } = await createPilotFixture();
    const queue = engine.manual!;
    const [message] = await queue.list(now.toISOString());
    await queue.markSent(message.id, now.toISOString());
    await recordManualReply(engine, message.checkinId, "help", now);
    const messages = await queue.list(now.toISOString());
    expect(messages.find(({ kind }) => kind === "help")).toMatchObject({ name: "Sara", text: expect.stringMatching(/Checked, all good\nhttp:\/\/localhost:3100\/ack\//) });
    expect(messages.some(({ kind }) => kind === "thanks")).toBe(true);
  });

  it("does not escalate a queued check-in the operator never sent", async () => {
    const { engine, now } = await createPilotFixture();
    await tick(engine, new Date(+now + 120 * MINUTE));
    await tick(engine, new Date(+now + 300 * MINUTE));
    expect((await engine.store.checkins("baedbcba-64b2-4fcc-b0f4-77be012ceae8", now.toISOString()))[0].status).toBe("scheduled");
    expect((await engine.manual!.list(now.toISOString())).map(({ kind }) => kind)).toEqual(["checkin"]);
  });
});

describe("monitoring", () => {
  it("accepts fresh heartbeats only and never puts connection errors in the body", async () => {
    const now = new Date("2026-12-02T04:05:00.000Z");
    expect(healthyHeartbeat("2026-12-02T04:00:00.001Z", now)).toBe(true);
    for (const value of [null, "bad-date", "2026-12-02T04:00:00.000Z", "2026-12-02T04:05:01.000Z"]) expect(healthyHeartbeat(value, now)).toBe(false);
    expect((await healthResponse(async () => now.toISOString(), now)).status).toBe(200);
    const failed = await healthResponse(async () => { throw new Error("do not send this token"); }, now);
    expect(failed.status).toBe(503);
    expect(failed.headers.get("Cache-Control")).toBe("no-store");
    expect(await failed.json()).toEqual({ status: "unavailable" });
  });

  it("drops personal data even when it appears in unexpected exception and frame fields", () => {
    const privateText = "Sara +12025550101 Need help from my family";
    const event = scrubEvent({ type: undefined, event_id: "f".repeat(32), message: privateText,
      user: { username: privateText, email: "sara@example.test" }, request: { url: `https://example.test/${privateText}`, data: privateText },
      contexts: { custom: { arbitrary: privateText } }, breadcrumbs: [{ message: privateText }], extra: { unexpected: privateText },
      exception: { values: [{ type: privateText, value: privateText, stacktrace: { frames: [{
        function: privateText, filename: privateText, abs_path: privateText, context_line: privateText, vars: { privateText }, lineno: 10, colno: 4,
      }] } }] },
    });
    expect(JSON.stringify(event)).not.toMatch(/Sara|12025550101|family|example\.test/);
    expect(event.exception?.values?.[0]).toEqual({ type: "Error", value: "Application error", stacktrace: { frames: [{ filename: "application.js", lineno: 10, colno: 4 }] } });
  });
});
