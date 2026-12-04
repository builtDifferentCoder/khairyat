import { randomUUID } from "node:crypto";
import type { ParentWithContacts } from "@/lib/dashboard/types";
import type { Completion, EngineStore, Event, Job, Reply } from "./engine";
import { DAY, MINUTE, type EngineCheckin, type Stage } from "./escalation";

type MemoryJob = Job & { runAt: string; lease: number; finished: boolean; providerId?: string };
type MemoryCheckin = EngineCheckin & { localDay: string; alerts: Array<{ id: string; acknowledged_at: string | null }> };

export class MemoryEngineStore implements EngineStore {
  readonly rows: MemoryCheckin[] = [];
  readonly jobs: MemoryJob[] = [];
  readonly events = new Map<string, Event>();
  readonly heartbeats: Array<{ now: string; state: string }> = [];

  constructor(readonly parents: ParentWithContacts[]) {}

  async listParents() { return this.parents.filter(({ active }) => active); }

  async parentForCheckin(id: string) {
    return this.parents.find((p) => p.id === this.rows.find((row) => row.id === id)?.parent_id) ?? null;
  }

  async createCheckin(parentId: string, scheduledAt: string, localDay: string) {
    if (this.rows.some((row) => row.parent_id === parentId && (row.scheduled_at === scheduledAt || row.localDay === localDay))) return;
    this.rows.push({ id: randomUUID(), parent_id: parentId, scheduled_at: scheduledAt, localDay, sent_at: null, replied_at: null, status: "scheduled", wa_planned: [], alerts: [] });
  }

  async checkins(parentId: string, since: string) {
    return structuredClone(this.rows.filter((row) => row.parent_id === parentId && row.scheduled_at >= since));
  }

  async plan(checkin: EngineCheckin, stage: Stage, contactIds: string[], now: string) {
    const row = this.rows.find(({ id }) => id === checkin.id);
    if (!row || row.status !== checkin.status || row.wa_planned.includes(stage) || row.alerts.some((a) => a.acknowledged_at)) return;
    row.wa_planned.push(stage);
    if (stage === "missed") row.status = "missed";
    if (stage === "checkin" || stage === "reminder") {
      this.enqueue(row.id, stage, now);
    } else {
      for (const contactId of contactIds) row.alerts.push({ id: this.enqueue(row.id, stage, now, contactId), acknowledged_at: null });
    }
  }

  async claim(now: string, checkinId?: string) {
    const priority = (job: MemoryJob) => job.kind === "help" ? 0 : job.kind === "thanks" ? 1 : 2;
    const job = this.jobs.filter((j) => !j.finished && j.runAt <= now && j.lease <= Date.parse(now) && (!checkinId || j.checkin_id === checkinId))
      .sort((a, b) => priority(a) - priority(b) || a.runAt.localeCompare(b.runAt))[0];
    if (!job) return null;
    job.claim_token = randomUUID();
    job.lease = Date.parse(now) + 2 * MINUTE;
    return { ...job };
  }

  async runningJob(job: Job, now: string) {
    const stored = this.jobs.find(({ id }) => id === job.id);
    const row = this.rows.find(({ id }) => id === job.checkin_id);
    const parent = this.parents.find(({ id }) => id === row?.parent_id);
    if (!row || !parent?.active || !stored || stored.claim_token !== job.claim_token || stored.finished || stored.lease <= Date.parse(now)) return false;
    if (job.kind === "thanks") return true;
    if (row.alerts.some((a) => a.acknowledged_at)) return false;
    if (job.kind === "help") return row.status === "needs_help";
    if (job.kind === "missed" || job.kind === "backup") return row.status === "missed";
    return ["scheduled", "sent", "reminded"].includes(row.status) && Date.parse(now) < Date.parse(row.scheduled_at) + parent.alert_after_min * MINUTE;
  }

  async finish(job: Job, now: string, outcome: Completion) {
    const stored = this.jobs.find(({ id }) => id === job.id);
    const row = this.rows.find(({ id }) => id === job.checkin_id);
    if (!stored || !row || stored.finished || stored.claim_token !== job.claim_token) return;
    if (outcome.error) await this.log({ event_key: `failure:${job.claim_token}`, direction: "out", wa_message_id: null, raw_payload: outcome.error, cost_usd: null });
    if (outcome.retryAt || outcome.fallBack) {
      stored.failures = outcome.fallBack ? 0 : stored.failures + 1;
      stored.channel = outcome.fallBack ? "email" : stored.channel;
      stored.runAt = outcome.retryAt ?? now;
      stored.lease = 0;
      stored.claim_token = "";
      return;
    }
    stored.finished = true;
    if (!outcome.delivery) return;
    stored.providerId = outcome.delivery.id;
    await this.log({ event_key: `send:${job.claim_token}`, direction: "out", wa_message_id: outcome.delivery.id, raw_payload: outcome.delivery.payload, cost_usd: outcome.delivery.cost });
    if (job.kind === "checkin" || job.kind === "reminder") {
      row.sent_at ??= now;
      if (["scheduled", "sent", "reminded"].includes(row.status)) row.status = job.kind === "reminder" || row.status === "reminded" ? "reminded" : "sent";
    }
  }

  async heartbeat(now: string, state: string) { this.heartbeats.push({ now, state }); }

  async reply(reply: Reply, now: string) {
    const key = `in:${reply.id}`;
    if (this.events.has(key)) return false;
    this.events.set(key, { event_key: key, direction: "in", wa_message_id: reply.id, raw_payload: reply.payload, cost_usd: 0 });
    const row = this.rows.find(({ id }) => id === reply.checkinId);
    const parent = this.parents.find(({ id }) => id === row?.parent_id);
    if (!row || !parent?.active || parent.whatsapp_number !== reply.phone || reply.at < row.scheduled_at || reply.at > now ||
      Date.parse(now) - Date.parse(row.scheduled_at) >= DAY || (row.replied_at && reply.at < row.replied_at) ||
      !this.jobs.some((j) => j.checkin_id === row.id && (j.kind === "checkin" || j.kind === "reminder") && j.claim_token)) return false;
    row.replied_at = reply.at;
    row.status = reply.answer === "fine" ? "replied_ok" : "needs_help";
    this.enqueue(row.id, "thanks", now, null, reply.at);
    return true;
  }

  async log(event: Event) { if (!this.events.has(event.event_key)) this.events.set(event.event_key, event); }

  async deliveryStatus(event: Event, failed: boolean, now: string) {
    if (this.events.has(event.event_key)) return;
    this.events.set(event.event_key, event);
    if (!failed) return;
    const job = this.jobs.find((entry) => entry.channel === "whatsapp" && entry.providerId === event.wa_message_id);
    if (!job) return;
    const parent = await this.parentForCheckin(job.checkin_id);
    const contact = parent?.contacts.find(({ id }) => id === job.contact_id);
    job.providerId = undefined;
    if (job.failures >= 3 && !contact?.email) return;
    job.finished = false;
    job.lease = 0;
    if (job.failures >= 3) {
      job.channel = "email";
      job.failures = 0;
      job.runAt = now;
    } else {
      job.runAt = new Date(Date.parse(now) + 2 ** job.failures * MINUTE).toISOString();
      job.failures++;
    }
  }

  async ackDetails(alertId: string) {
    const row = this.rows.find((entry) => entry.alerts.some((alert) => alert.id === alertId && !alert.acknowledged_at));
    const parent = this.parents.find(({ id }) => id === row?.parent_id);
    if (!row || !parent) return null;
    return {
      sentAt: row.sent_at,
      scheduledAt: row.scheduled_at,
      alertAt: this.jobs.find(({ id }) => id === alertId)?.created_at ?? null,
      needsHelp: row.status === "needs_help",
      parent,
    };
  }

  async ack(alertId: string, now: string) {
    const alert = this.rows.flatMap((row) => row.alerts).find(({ id }) => id === alertId);
    if (!alert || alert.acknowledged_at) return false;
    alert.acknowledged_at = now;
    return true;
  }

  private enqueue(checkinId: string, kind: Job["kind"], now: string, contactId: string | null = null, inboundAt: string | null = null) {
    const id = randomUUID();
    this.jobs.push({ id, checkin_id: checkinId, kind, contact_id: contactId, inbound_at: inboundAt, channel: "whatsapp", created_at: now, runAt: now, failures: 0, claim_token: "", lease: 0, finished: false });
    return id;
  }
}
