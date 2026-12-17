// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runNotificationTick } from "@/lib/notifications/deliver";
import { readLink } from "@/lib/notifications/links";
import { subscriptionPublicKey } from "@/lib/notifications/vapid";

const { push, email } = vi.hoisted(() => ({ push: vi.fn(), email: vi.fn() }));
vi.mock("@/lib/notifications/push", () => ({ pushChannel: () => ({ send: push }) }));
vi.mock("@/lib/notifications/email", () => ({ resendChannel: () => ({ send: email }) }));

const owner = "575ba7d6-a309-4400-ae2d-451fcb726a62";
const contact = "475ba7d6-a309-4400-ae2d-451fcb726a62";
const checkin = "b9257d23-d77c-4861-82d5-0601aa372d8a";
const now = new Date("2026-10-25T11:00:00Z");
const secret = "test-alert-signing-secret";
const alert = {
  id: 1, kind: "missed", delivery_key: `missed:${checkin}:${contact}`,
  owner_id: owner, person_id: contact, checkin_id: checkin, invite_version: null, created_at: now.toISOString(),
};

function fixture({ paused = false, status = "missed", kind = "missed", pushOnly = false, verified = true, linked = true, eligible = false } = {}) {
  const profile = { user_id: owner, display_name: "Ali", timezone: "Europe/London", paused_until: paused ? "2026-10-25" : null };
  const job: Record<string, unknown> = { ...alert, kind, mail_payload: null,
    delivery_key: alert.delivery_key + (pushOnly ? ":push" : "") };
  const tables: Record<string, object> = {
    profiles: profile,
    person_alerts: { email: "sara@example.test" },
    people: { id: contact, email: "sara@example.test", status: "accepted", contact_user_id: linked ? "test-device" : null },
    checkins: { id: checkin, status, alert_at: "2026-10-25T11:00:00Z", resolved_at: null },
    push_subscriptions: [{ id: "browser", endpoint: "https://fcm.googleapis.com/abc", auth: "auth", p256dh: "key", failed_count: 0 }],
    notification_jobs: job,
  };
  const updates = vi.fn();
  const enqueue = vi.fn();
  const rpc = vi.fn<(method: string, params: Record<string, unknown>) => Promise<{ data: object[] | boolean | null; error: null }>>()
    .mockImplementation(async (method) => ({
      data: method === "khairyat_claim_notifications" ? [job] : method === "khairyat_club_can_join" ? eligible : null, error: null,
    }));
  const db = {
    rpc,
    auth: { admin: { async getUserById() {
      return { data: { user: { email: verified ? "SaRa@example.test" : "other@example.test", email_confirmed_at: now } }, error: null };
    } } },
    from(table: string) {
      const result = { data: tables[table], error: null };
      const chain = {
        select: () => chain, eq: () => chain, is: () => chain, order: () => chain,
        maybeSingle: async () => result, limit: async () => result,
        update(value: object) {
          updates(table, value);
          if (table === "notification_jobs") Object.assign(job, value);
          return chain;
        },
        async insert(value: object) { updates(table, value); return { error: null }; },
        delete() { return chain; },
        async upsert(value: object, options: object) {
          enqueue(table, value, options);
          return { data: null, error: null };
        },
      };
      return chain;
    },
  } as unknown as SupabaseClient;
  return { db, rpc, updates, enqueue, profile, job, tables };
}

describe("notification tick", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    email.mockResolvedValue({ id: "resend-message" });
    vi.stubEnv("ALERT_SIGNING_SECRET", secret);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://khairyat.example.test");
    vi.stubEnv("RESEND_API_KEY", "fake");
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "");
    vi.stubEnv("VAPID_PUBLIC_KEY", subscriptionPublicKey(true));
    vi.stubEnv("VAPID_PRIVATE_KEY", Buffer.from([...Array(31).fill(0), 1]).toString("base64url"));
    vi.stubEnv("VAPID_SUBJECT", "mailto:hello@example.test");
  });
  it.each([true,false])("checks eligibility at Club push time (%s)", async eligible => {
    const {db,job,enqueue} = fixture({kind:"club-unlock",eligible});
    Object.assign(job,{delivery_key:"club-unlock:" + owner, person_id:null, checkin_id:null});
    await runNotificationTick(db, now);
    if (!eligible) {
      expect(push).not.toHaveBeenCalled();
      expect(enqueue).not.toHaveBeenCalled();
      return;
    }
    expect(enqueue).toHaveBeenCalledWith("notifications",expect.objectContaining({user_id:owner,kind:"club",url:"/club"}), expect.anything());
    expect(push).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({body:"You've unlocked Yep Club!",url:"/club"}));
  });

  it("pushes the original acceptance without creating a duplicate Inbox row", async () => {
    const { db, tables, job, enqueue } = fixture({ kind: "invite-accepted" });
    job.delivery_key = "accept:" + checkin;
    job.checkin_id = null;
    tables.notifications = { id: checkin, body: "Someone accepted your invite" };
    expect((await runNotificationTick(db, now)).sent).toBe(1);
    expect(push).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ notificationId: checkin, url: "/people" }));
    expect(enqueue).not.toHaveBeenCalled();
  });

  afterEach(() => vi.unstubAllEnvs());

  it("stores the ask even without a device and reuses its id on retry", async () => {
    const {db, tables, enqueue} = fixture({kind:"ask", status:"pending"});
    Object.assign(tables.checkins,{alert_at:"2026-10-25T13:00:00Z"});
    tables.push_subscriptions = [];
    await runNotificationTick(db, now);
    await runNotificationTick(db, now);
    expect(push).not.toHaveBeenCalled();
    expect(enqueue.mock.calls[0][1]).toMatchObject({kind:"ask",url:"/today",user_id:owner,id:expect.any(String)});
    expect(enqueue.mock.calls[1][1]).toEqual(enqueue.mock.calls[0][1]);
  });

  it.each(["ask", "reminder"])("logs and retries a transient %s failure", async (kind) => {
    const { db, tables, updates, rpc, enqueue } = fixture({ kind, status: "pending" });
    Object.assign(tables.checkins, { alert_at: "2026-10-25T13:00:00Z" });
    push.mockRejectedValueOnce({ statusCode: 503 });
    expect(await runNotificationTick(db, now)).toMatchObject({ failed: 1 });
    expect(enqueue).toHaveBeenCalledWith("notifications", expect.objectContaining({user_id:owner, id:push.mock.calls[0][1].notificationId}), expect.objectContaining({ignoreDuplicates:true}));
    expect(enqueue.mock.invocationCallOrder[0]).toBeLessThan(push.mock.invocationCallOrder[0]);
    expect(updates).toHaveBeenCalledWith("push_deliveries", expect.objectContaining({ user_id: owner, kind: kind === "ask" ? "ask" : "remind" }));
    expect(updates).toHaveBeenCalledWith("push_deliveries", { result: "failed", error: "HTTP 503" });
    expect(rpc).toHaveBeenCalledWith("khairyat_finish_notification", expect.objectContaining({ p_retry: true }));
    expect(await runNotificationTick(db, now)).toMatchObject({ sent: 1 });
    expect(updates).toHaveBeenCalledWith("push_deliveries", { result: "accepted", error: null });
  });

  it("pushes a tier celebration without exposing an account identifier", async () => {
    const { db, tables, job } = fixture({ kind: "tier", status: "checked_in" });
    job.delivery_key = "tier:" + checkin + ":30";
    Object.assign(tables.checkins, { checked_in_at: "2026-10-25T10:30:00Z" });
    expect(await runNotificationTick(db, now)).toMatchObject({ sent: 1 });
    expect(push).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      body: "You're a Sunriser now.", url: expect.stringMatching(/\/streaks$/),
    }));
    expect(email).not.toHaveBeenCalled();
  });

  it("routes Add back to the recipient's inbox without email", async () => {
    const { db, job, tables, profile } = fixture({ kind: "invite" });
    profile.display_name = "Ali Private";
    job.invite_version = now.toISOString();
    Object.assign(tables.people, { status: "invited", invited_at: job.invite_version, email: null });
    expect(await runNotificationTick(db, now)).toMatchObject({ sent: 1 });
    expect(push).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      body: "Ali added you as one of their people", url: expect.stringMatching(/\/inbox$/),
    }));
    expect(email).not.toHaveBeenCalled();
  });

  it("sends both confirmation choices with a signed, 14-day invitation and records the provider ID", async () => {
    const { db, updates, job, tables, profile } = fixture({ kind: "invite" });
    profile.display_name = "Ali Private";
    job.invite_version = now.toISOString();
    Object.assign(tables.people, { status: "invited", invited_at: job.invite_version });
    expect(await runNotificationTick(db, now)).toMatchObject({ sent: 1 });
    const { title, body, html } = email.mock.calls[0][1];
    expect(title).toBe("Ali added you as one of their people");
    expect(html).not.toContain("Private");
    expect(html).toContain(">Accept</a>");
    expect(html).toContain(">Decline</a>");
    const url = new URL(body.match(/Accept: (https:\/\/\S+)/)[1]);
    expect(body).toContain(url.href + "?decline=1");
    const token = url.pathname.split("/").at(-1)!;
    expect(readLink(token, "invite", secret, +now)?.expires).toBe(+now + 14 * 86400000);
    expect(updates).toHaveBeenCalledWith("people", { mail_id: "resend-message", delivery_status: "sent" });
  });

  it("delivers to a push-only personal contact without sending mail", async () => {
    const { db, tables } = fixture({ pushOnly: true });
    Object.assign(tables.people, { email: null });
    expect(await runNotificationTick(db, now)).toMatchObject({ sent: 1 });
    expect(email).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("uses a common time and lease, sends email, and queues linked recipients' push separately", async () => {
    const { db, rpc, enqueue } = fixture();
    expect(await runNotificationTick(db, now)).toEqual({ sent: 1, failed: 0, skipped: 0 });
    expect(rpc).toHaveBeenCalledWith("khairyat_tick", { p_now: now.toISOString() });
    const request = rpc.mock.calls.find(([method]) => method === "khairyat_claim_notifications");
    expect(request?.[1]).toEqual({ p_limit: 12, p_lease: expect.any(String) });
    expect(email).toHaveBeenCalledWith("sara@example.test", expect.objectContaining({
      idempotencyKey: alert.delivery_key, body: expect.stringContaining("Khairyat is not an emergency service."),
      html: expect.stringContaining("/unsubscribe/"),
    }));
    expect(email.mock.calls[0]?.[1].html).toContain('src="https://khairyat.com/brand/khairyat-logo-wordmark-plum.png"');
    expect(enqueue).toHaveBeenCalledWith("notification_jobs",
      expect.objectContaining({ delivery_key: alert.delivery_key + ":push", person_id: contact, checkin_id: checkin }),
      { onConflict: "delivery_key", ignoreDuplicates: true });
    expect(rpc).toHaveBeenCalledWith("khairyat_finish_notification",
      expect.objectContaining({ p_id: alert.id, p_channel: "email", p_result: "sent", p_retry: false }));
  });

  it("keeps acceptance separate from consent to alert email", async () => {
    const { db, tables } = fixture();
    tables.person_alerts = { email: null };
    expect(await runNotificationTick(db, now)).toMatchObject({ skipped: 1 });
    expect(email).not.toHaveBeenCalled();
    tables.person_alerts = { email: "alerts@example.test" };
    expect(await runNotificationTick(db, now)).toMatchObject({ sent: 1 });
    expect(email).toHaveBeenCalledWith("alerts@example.test", expect.anything());
  });

  it("sends the independent push with the signed alert", async () => {
    const { db, rpc } = fixture({ pushOnly: true });
    expect(await runNotificationTick(db, now)).toEqual({ sent: 1, failed: 0, skipped: 0 });
    expect(push).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ idempotencyKey: alert.delivery_key + ":push" }));
    const url = String(push.mock.calls[0][1].url);
    expect(readLink(url.replace("/alert/", ""), "alert", secret, now.getTime())).toMatchObject({ person: contact, checkin });
    expect(email).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("khairyat_finish_notification",
      expect.objectContaining({ p_id: alert.id, p_channel: "push", p_result: "sent", p_retry: false }));
  });

  it("retries a temporary push failure without repeating email", async () => {
    push.mockRejectedValueOnce(new Error("push unavailable"));
    const { db, updates, rpc } = fixture({ pushOnly: true });
    expect((await runNotificationTick(db, now)).failed).toBe(1);
    expect(updates).toHaveBeenCalledWith("push_subscriptions", { failed_count: 1 });
    expect(rpc).toHaveBeenCalledWith("khairyat_finish_notification",
      expect.objectContaining({ p_channel: "push", p_result: "failed", p_retry: true }));
    expect(email).not.toHaveBeenCalled();
  });

  it("does not send a push if the linked email changed or enqueue one for an unlinked recipient", async () => {
    expect((await runNotificationTick(fixture({ pushOnly: true, verified: false }).db, now)).skipped).toBe(1);
    const { db, enqueue } = fixture({ linked: false });
    expect((await runNotificationTick(db, now)).sent).toBe(1);
    expect(push).not.toHaveBeenCalled();
    expect(enqueue).not.toHaveBeenCalled();
    expect(email).toHaveBeenCalledTimes(1);
  });

  it("skips paused or already resolved work and releases the lease without communicating", async () => {
    for (const input of [{ paused: true }, { status: "checked_in" }]) {
      const { db, rpc } = fixture(input);
      expect((await runNotificationTick(db, now)).skipped).toBe(1);
      expect(rpc).toHaveBeenCalledWith("khairyat_finish_notification", expect.objectContaining({ p_result: "skipped", p_retry: false }));
    }
    expect(push).not.toHaveBeenCalled();
    expect(email).not.toHaveBeenCalled();
  });

  it("keeps a failed email eligible for a retry with the same delivery key", async () => {
    email.mockRejectedValueOnce(new Error("temporary outage"));
    const { db, rpc, profile, enqueue } = fixture();
    expect((await runNotificationTick(db, now)).failed).toBe(1);
    expect(rpc).toHaveBeenCalledWith("khairyat_finish_notification",
      expect.objectContaining({ p_result: "failed", p_retry: true, p_channel: "email" }));
    profile.display_name = "Alex";
    expect((await runNotificationTick(db, now)).sent).toBe(1);
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    expect(email.mock.calls.map(([, mail]) => mail.idempotencyKey)).toEqual([alert.delivery_key, alert.delivery_key]);
    expect(email.mock.calls[0][1]).toEqual(email.mock.calls[1][1]);
  });
});
