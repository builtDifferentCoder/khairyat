import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { WebPushError } from "web-push";
import { streakTier } from "@/lib/checkin/streaks";
import { localDay, displayTime } from "@/lib/checkin/schedule";
import type { Checkin, Person, Profile } from "@/lib/checkin/types";
import { SITE_NAME } from "@/lib/site";
import { siteUrl } from "@/lib/site-url";
import type { Notification, NotificationChannelKind } from "./channel";
import { visibleEmail } from "@/lib/auth/account";
import { deliveryText as t, emailNotice } from "./delivery-copy";
import { resendChannel } from "./email";
import { DAY_MS, hashLink, INVITE_DAYS, signLink } from "./links";
import { pushChannel } from "./push";
import { vapidConfiguration } from "./vapid";
import { signPushCheckin } from "./push-token";

type PreparedMail = { recipient: string; notice: Notification };
type Job = {
  id: number;
  attempts?: number;
  delivery_key: string;
  kind: "club-unlock" | "invite-accepted" | "tier" | "invite" | "ask" | "reminder" | "missed" | "reached" | "checked-in" | "club-request" | "club-accepted" | "club-entered";
  owner_id: string;
  person_id: string | null;
  checkin_id: string | null;
  invite_version: string | null;
  created_at: string;
  mail_payload: PreparedMail | null;
};

type Subscription = { id: string; endpoint: string; auth: string; p256dh: string; failed_count: number };
type Item = Checkin & { resolved_at: string | null };
type Outcome = { result: "sent" | "failed" | "skipped"; channel: NotificationChannelKind | null; retry: boolean };

const skipped: Outcome = { result: "skipped", channel: null, retry: false };
const sent = (channel: NotificationChannelKind): Outcome => ({ result: "sent", channel, retry: false });
const failed = (channel: NotificationChannelKind | null): Outcome => ({ result: "failed", channel, retry: true });
const limit = 12;

function dataOrThrow<T>({ data, error }: { data: T; error: unknown }) {
  if (error) throw error;
  return data;
}

function vapidChannel() {
  const settings = vapidConfiguration();
  return settings.error ? null : pushChannel(settings);
}

type PushKind = "invite_accepted" | "ask" | "remind" | "alert" | "checked_in" | "test" | "invite_received" | "ghost_room_request" | "club" | "streak_tier";

export async function logAttempt(query: PromiseLike<{ error: unknown }>) {
  try {
    const { error } = await query;
    if (!error) return;
  } catch { /* A logging outage must never suppress the push. */ }
  console.error("Push delivery log unavailable");
}

export async function notifyDevices(db: SupabaseClient, user: string, notification: {
  body: string; url?: string; idempotencyKey: string; checkinToken?: string;
  kind: PushKind; existingId?: string; source?: string; device?: { endpoint: string; keys: { auth: string; p256dh: string } }; ttl?: number; retry?: boolean;
}) {
  // Stable across leases and devices. Never persist signed action tokens.
  const hash = createHash("sha256").update(user + ":" + notification.idempotencyKey).digest("hex");
  const id = notification.existingId ?? [hash.slice(0,8),hash.slice(8,12),"8"+hash.slice(13,16),"a"+hash.slice(17,20),hash.slice(20,32)].join("-");
  const target = new URL(notification.url ?? "/today", siteUrl());
  const error = notification.existingId ? null : (await db.from("notifications").upsert({
    id, user_id: user, kind: notification.kind === "alert" ? "missed_alert" : notification.kind,
    title: SITE_NAME, body: notification.body, data: { source: notification.source },
    url: notification.kind === "alert" ? "/looking-out-for" : target.pathname + target.search,
  }, { onConflict: "id", ignoreDuplicates: true })).error;
  // Preserve existing safety pushes during rollout before the owner applies the migration.
  if (error && !["PGRST205", "42P01"].includes(error.code)) throw error;
  const channel = vapidChannel();
  const kind = notification.kind;
  async function record(result: "skipped" | "failed" | "sending", error: string | null, id = randomUUID(), device_key?: string) {
    await logAttempt(db.from("push_deliveries").insert({ id, user_id: user, kind, result, error, device_key }));
  }
  if (!channel) {
    await record("failed", "configuration");
    return "failed" as const;
  }
  const subscriptions = notification.device ? [{ id: "test", endpoint: notification.device.endpoint, ...notification.device.keys, failed_count: 0 }] : dataOrThrow(await db.from("push_subscriptions")
    .select("id,endpoint,auth,p256dh,failed_count").eq("user_id", user)
    .order("last_success_at", { ascending: false, nullsFirst: false }).limit(8)) as Subscription[];
  if (!subscriptions.length) await record("skipped", "no_subscription");
  const notificationId = error ? undefined : id;
  const results = await Promise.all(subscriptions.map(async ({ id, endpoint, auth, p256dh, failed_count }) => {
    const deviceKey = createHash("sha256").update(notification.idempotencyKey + ":" + id).digest("hex");
    if (notification.retry) {
      const { data } = await db.from("push_deliveries").select("id").eq("device_key", deviceKey)
        .eq("result", "accepted").limit(1);
      if (data?.length) return "sent";
    }
    const receipt = randomUUID();
    await record("sending", null, receipt, deviceKey);
    async function finish(result: "accepted" | "failed", error: string | null) {
      await logAttempt(db.from("push_deliveries").update({ result, error }).eq("id", receipt));
    }
    try {
      await channel.send({ subscription: { endpoint, keys: { p256dh, auth } }, checkinToken: notification.checkinToken },
        { body: notification.body, idempotencyKey: notification.idempotencyKey, url: notification.url, ttl: notification.ttl, notificationId, receipt, title: SITE_NAME });
    } catch (error) {
      const code = (error as Partial<WebPushError>)?.statusCode;
      await finish("failed", typeof code === "number" ? "HTTP " + code : "transport");
      if (notification.device) {
        if (code === 404 || code === 410) {
          await db.from("push_subscriptions").delete().eq("user_id", user).eq("endpoint", endpoint);
        }
        throw error;
      }
      if (code === 404 || code === 410) {
        await db.from("push_subscriptions").delete().eq("id", id);
      } else {
        await db.from("push_subscriptions").update({ failed_count: failed_count + 1 }).eq("id", id).eq("failed_count", failed_count);
      }
      return code === 404 || code === 410 ? "unavailable" : "failed";
    }
    await finish("accepted", null);
    if (!notification.device) await db.from("push_subscriptions").update({ failed_count: 0, last_success_at: new Date().toISOString() }).eq("id", id);
    return "sent";
  }));
  if (results.includes("failed")) return "failed" as const;
  return results.includes("sent") ? "sent" : "unavailable";
}

async function verifiedRecipient(db: SupabaseClient, contact: Person) {
  if (!contact.contact_user_id) return null;
  if (contact.email === null) return contact.contact_user_id;
  const { data, error } = await db.auth.admin.getUserById(contact.contact_user_id);
  if (error && error.code !== "user_not_found") throw error;
  return data?.user?.email_confirmed_at && data.user.email?.toLowerCase() === contact.email.toLowerCase()
    ? contact.contact_user_id : null;
}

async function sendMail(mail: PreparedMail, db?: SupabaseClient, job?: Job) {
  if (!visibleEmail(mail.recipient)) return skipped;
  const apiKey = process.env.RESEND_API_KEY;
  let id: string | null = null;
  if (apiKey) {
    try {
      const result = await resendChannel(apiKey).send(mail.recipient, mail.notice);
      id = result.id;
    } catch {
      // Record the failure without logging the address or the signed link.
    }
  }
  if (db && job?.kind === "invite") {
    dataOrThrow(await db.from("people").update({ mail_id: id, delivery_status: id ? "sent" : "failed" })
      .eq("id", job.person_id).eq("invited_at", job.invite_version).eq("status", "invited"));
  }
  return id ? sent("email") : failed("email");
}

async function deliver(db: SupabaseClient, job: Job, now: Date, lease: string): Promise<Outcome> {
  if (job.kind === "club-request" || job.kind === "club-accepted" || job.kind === "club-entered") {
    const letter = dataOrThrow(await db.rpc(job.kind === "club-entered" ? "khairyat_ghost_entered_notice" : "khairyat_club_notice",
      { p_job: job.id, p_lease: lease })) as string | null;
    if (!letter) return skipped;
    const body = job.kind === "club-request" ? t("club.notification.request", { letter }) : job.kind === "club-entered"
      ? t("club.notification.entered", { letter }) : t("club.notification.accepted");
    const idempotencyKey = job.delivery_key;
    const url = new URL(job.kind === "club-request" ? "/inbox" : "/club?view=requests", siteUrl()).href;
    if (await notifyDevices(db, job.owner_id, { kind: job.kind === "club-request" ? "ghost_room_request" : "club", source: job.kind === "club-request" ? idempotencyKey.split(":")[1] : undefined, body, url, idempotencyKey }) === "sent") return sent("push");
    const { data, error } = await db.auth.admin.getUserById(job.owner_id);
    if (error && error.code !== "user_not_found") throw error;
    const email = data?.user?.email_confirmed_at && data.user.email;
    if (!email) return skipped;
    const message = emailNotice(body, undefined, { label: t("club.title"), url });
    return sendMail({ recipient: email, notice: {
      title: t("club.title"), idempotencyKey, html: message.html, body: message.text,
    } });
  }
  const [profile, person, checkin] = await Promise.all([
    db.from("profiles").select("user_id,display_name,timezone,paused_until,shared_phone,checkin_time,reminder_after_minutes,alert_after_minutes").eq("user_id", job.owner_id).is("deleted_at", null).maybeSingle(),
    job.person_id ? db.from("people").select("id,name,email,status,invited_at,contact_user_id").eq("id", job.person_id)
      .eq("owner_id", job.owner_id).maybeSingle() : null,
    job.checkin_id ? db.from("checkins").select("*").eq("id", job.checkin_id).eq("user_id", job.owner_id).maybeSingle() : null,
  ]);
  const owner = dataOrThrow(profile) as Profile | null;
  const contact = person ? dataOrThrow(person) as Person | null : null;
  const row = checkin ? dataOrThrow(checkin) as Item | null : null;
  if (!owner) return skipped;

  const signingSecret = process.env.ALERT_SIGNING_SECRET ?? "";
  const nowMs = now.getTime();
  const key = job.delivery_key;
  const name = owner.display_name.trim().split(/\s+/)[0];
  const zone = owner.timezone.split("/").at(-1)?.replaceAll("_", " ") || owner.timezone;
  const paused = Boolean(owner.paused_until && owner.paused_until >= localDay(now, owner.timezone));
  if (job.kind === "club-unlock") {
    if (nowMs - Date.parse(job.created_at) > DAY_MS ||
        !dataOrThrow(await db.rpc("khairyat_club_can_join", { p_user: owner.user_id }))) return skipped;
    const outcome = await notifyDevices(db, owner.user_id, {
      kind: "club", body: t("club.readyToJoin"), url: "/club", idempotencyKey: key, retry: true,
    });
    return outcome === "sent" ? sent("push") : outcome === "failed" ? failed("push") : skipped;
  }
  if (job.kind === "invite-accepted") {
    if (contact?.status !== "accepted" || nowMs - Date.parse(job.created_at) > DAY_MS) return skipped;
    const item = dataOrThrow(await db.from("notifications").select("id,body")
      .eq("id", key.slice("accept:".length)).eq("kind", "invite_accepted").eq("user_id", owner.user_id)
      .eq("data->>person", contact.id).maybeSingle());
    if (!item) return skipped;
    const outcome = await notifyDevices(db, owner.user_id, {
      kind: "invite_accepted", existingId: item.id, body: item.body, url: "/people", idempotencyKey: key, retry: true,
    });
    return outcome === "sent" ? sent("push") : outcome === "failed" ? failed("push") : skipped;
  }
  if (job.kind === "tier") {
    const days = Number(key.split(":").at(-1));
    const { current, promoted } = streakTier(days);
    if (!promoted || !row?.checked_in_at || row.status !== "checked_in" ||
        Date.parse(row.checked_in_at) >= Date.parse(row.alert_at) || nowMs - Date.parse(job.created_at) > DAY_MS) return skipped;
    const body = t("streaks.celebrate", { tier: current.key, name: t(`streaks.${current.key}`) });
    const outcome = await notifyDevices(db, owner.user_id, { kind: "streak_tier", body, url: new URL("/streaks", siteUrl()).href, idempotencyKey: key });
    return outcome === "sent" ? sent("push") : outcome === "failed" ? failed("push") : skipped;
  }
  if (job.kind === "ask" || job.kind === "reminder") {
    if (!row || row.status !== "pending" || paused || Date.parse(row.alert_at) <= nowMs) return skipped;
    const body = job.kind === "ask" ? t("checkin.push.message") : t("alerts.push.reminder");
    return await notifyDevices(db, owner.user_id, {
      source: row.id, kind: job.kind === "ask" ? "ask" : "remind", retry: (job.attempts ?? 1) > 1,
      ttl: Math.max(1, Math.floor((Date.parse(row.alert_at) - nowMs) / 1000)),
      body, idempotencyKey: key, checkinToken: signingSecret ? signPushCheckin(owner.user_id, row.id, signingSecret, nowMs) : undefined,
    }) === "sent" ? sent("push") : failed("push");
  }

  if (!contact || !job.invite_version && !row) return skipped;
  if (job.kind === "invite") {
    if (!job.invite_version || contact.status !== "invited" ||
        Date.parse(contact.invited_at ?? "") !== Date.parse(job.invite_version) ||
        Date.parse(job.invite_version) + INVITE_DAYS * DAY_MS <= nowMs) return skipped;
  } else if (contact.status !== "accepted" || !row) {
    return skipped;
  } else if (job.kind === "missed" && (row.status !== "missed" || row.resolved_at || paused)) {
    return skipped;
  }

  if (job.kind === "invite" && !contact.email) {
    if (!contact.contact_user_id) return skipped;
    const outcome = await notifyDevices(db, contact.contact_user_id, {
      kind: "invite_received", source: contact.id, body: t("alerts.email.invited", { name }), idempotencyKey: key, url: new URL("/inbox", siteUrl()).href,
    });
    return outcome === "sent" ? sent("push") : outcome === "failed" ? failed("push") : skipped;
  }

  // Keep the exact same request when a provider may have accepted an earlier attempt.
  if (job.mail_payload) return sendMail(job.mail_payload, db, job);
  if (!signingSecret) return failed(null);
  const unsubscribe = new URL("/unsubscribe/" + signLink({ purpose: "unsubscribe", person: contact.id }, signingSecret), siteUrl()).href;
  let title: string;
  let body: string;
  let decline: { label: string; url: string } | undefined;
  let cta: { label: string; url: string } | undefined;
  if (job.kind === "invite" && job.invite_version) {
    const expires = Date.parse(job.invite_version) + INVITE_DAYS * DAY_MS;
    const token = signLink({ purpose: "invite", person: contact.id, version: job.invite_version, expires }, signingSecret);
    const prepared = dataOrThrow(await db.from("people").update({ invite_token_hash: hashLink(token) }).eq("id", contact.id)
      .eq("status", "invited").eq("invited_at", job.invite_version).select("id").maybeSingle());
    if (!prepared) return skipped;
    title = t("alerts.email.invited", { name });
    body = t("alerts.invite.body", { name });
    const url = new URL("/invite/" + token, siteUrl()).href;
    cta = { label: t("alerts.invite.accept"), url };
    decline = { label: t("checkin.lookingOut.decline"), url: url + "?decline=1" };
    const recipient = dataOrThrow(await db.rpc("khairyat_invite_recipient", { p_person: contact.id }));
    if (recipient) await notifyDevices(db, recipient, {
      kind: "invite_received", source: contact.id, body: title, idempotencyKey: key + ":push", url: new URL("/inbox", siteUrl()).href,
    }).catch(() => {});
  } else if (job.kind === "missed" && row) {
    const token = signLink({
      purpose: "alert", person: contact.id, checkin: row.id, expires: Date.parse(job.created_at) + 7 * DAY_MS,
    }, signingSecret);
    title = t("alerts.push.headsUp", { name });
    body = t("alerts.missed.body", { name, time: displayTime(row.alert_at, owner.timezone), zone });
    cta = { label: t("alerts.email.alert"), url: new URL("/alert/" + token, siteUrl()).href };
    // Lease push separately so retries on either channel can't repeat the other.
    if (key.endsWith(":push")) {
      const recipient = await verifiedRecipient(db, contact);
      if (!recipient) return skipped;
      const outcome = await notifyDevices(db, recipient, {
        source: row.id, kind: "alert", retry: (job.attempts ?? 1) > 1, body: title, idempotencyKey: key, url: new URL(cta.url).pathname,
      });
      return outcome === "sent" ? sent("push") : outcome === "failed" ? failed("push") : skipped;
    }
    if (contact.contact_user_id) {
      dataOrThrow(await db.from("notification_jobs").upsert({
        delivery_key: key + ":push", kind: job.kind, owner_id: job.owner_id, person_id: contact.id,
        checkin_id: row.id, created_at: job.created_at,
      }, { onConflict: "delivery_key", ignoreDuplicates: true }));
    }
  } else {
    title = t("alerts.push.okay", { name });
    body = job.kind === "reached" ? t("alerts.email.reached", { name }) : t("alerts.missed.userConfirmed", { name });
    const recipient = await verifiedRecipient(db, contact);
    if (recipient) {
      const outcome = await notifyDevices(db, recipient, {
        source: row?.id, kind: "checked_in", url: "/looking-out-for", body, idempotencyKey: key, retry: (job.attempts ?? 1) > 1,
      });
      if (outcome === "sent") return sent("push");
      if (outcome === "failed" && (job.attempts ?? 1) < 8) return failed("push");
    }
  }

  let address = contact.email;
  if (job.kind !== "invite") {
    const preference = await db.from("person_alerts").select("email").eq("person_id", contact.id).maybeSingle();
    // Existing installations deliver to the original address until the migration runs.
    if (preference.error && !["PGRST205", "42P01"].includes(preference.error.code)) throw preference.error;
    if (!preference.error) address = preference.data?.email ?? null;
  }
  if (!address) return skipped;
  const email = emailNotice(body, unsubscribe, cta, decline);
  const mail = { recipient: address, notice: { idempotencyKey: key, title, body: email.text, html: email.html } };
  const prepared = dataOrThrow(await db.from("notification_jobs").update({ mail_payload: mail })
    .eq("id", job.id).eq("lease_id", lease).select("id").maybeSingle());
  return prepared ? sendMail(mail, db, job) : skipped;
}

export async function runNotificationTick(db: SupabaseClient, now: Date) {
  dataOrThrow(await db.rpc("khairyat_tick", { p_now: now.toISOString() }));
  try {
    const cleanup = await db.rpc("khairyat_clean_inbox");
    if (cleanup.error) console.error("Inbox retention unavailable");
  } catch { console.error("Inbox retention unavailable"); }
  const lease = randomUUID();
  const jobs = dataOrThrow(await db.rpc("khairyat_claim_notifications", { p_lease: lease, p_limit: limit })) as Job[];
  const counts = { sent: 0, failed: 0, skipped: 0 };
  for (let offset = 0; offset < jobs.length; offset += 6) {
    await Promise.all(jobs.slice(offset, offset + 6).map(async (job) => {
      const outcome = await deliver(db, job, now, lease).catch(() => failed(null));
      dataOrThrow(await db.rpc("khairyat_finish_notification", {
        p_id: job.id, p_lease: lease, p_result: outcome.result, p_channel: outcome.channel, p_retry: outcome.retry,
      }));
      counts[outcome.result] += 1;
    }));
  }
  return counts;
}
