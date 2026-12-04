import type { Contact, ParentWithContacts } from "@/lib/dashboard/types";
import { localDate } from "@/lib/dashboard/status";
import type { Delivery, SendEmail, WhatsAppClient } from "./client";
import { DAY, MINUTE, nextEscalation, scheduledToday, type EngineCheckin, type Stage } from "./escalation";
import { signAck } from "./security";
import { templateBodies, templateLanguages } from "./templates";
import { manualTemplate, type ManualQueue } from "./manual";

export type Job = {
  id: string;
  checkin_id: string;
  kind: Stage | "thanks";
  contact_id: string | null;
  channel: "whatsapp" | "email";
  failures: number;
  created_at: string;
  inbound_at: string | null;
  claim_token: string;
};

export type Reply = { id: string; checkinId: string; phone: string; answer: "fine" | "help"; at: string; payload: unknown };
export type Event = { event_key: string; direction: "in" | "out"; wa_message_id: string | null; raw_payload: unknown; cost_usd: number | null };
export type Completion = { delivery?: Delivery; retryAt?: string; fallBack?: boolean; error?: string; queued?: true };

export type AckDetails = {
  sentAt: string | null;
  scheduledAt: string;
  alertAt: string | null;
  needsHelp: boolean;
  parent: Pick<ParentWithContacts, "name" | "timezone" | "checkin_time" | "reminder_after_min" | "backup_after_min">;
};

export interface EngineStore {
  listParents(): Promise<ParentWithContacts[]>;
  parentForCheckin(id: string): Promise<ParentWithContacts | null>;
  createCheckin(parentId: string, scheduledAt: string, localDay: string): Promise<void>;
  checkins(parentId: string, since: string): Promise<Array<EngineCheckin & { alerts: Array<{ acknowledged_at: string | null }> }>>;
  plan(checkin: EngineCheckin, stage: Stage, contactIds: string[], now: string): Promise<void>;
  claim(now: string, checkinId?: string): Promise<Job | null>;
  runningJob(job: Job, now: string): Promise<boolean>;
  finish(job: Job, now: string, outcome: Completion): Promise<void>;
  heartbeat(now: string, state: "ok" | "disabled" | "error"): Promise<void>;
  reply(reply: Reply, receivedAt: string): Promise<boolean>;
  log(event: Event): Promise<void>;
  deliveryStatus(event: Event, failed: boolean, now: string): Promise<void>;
  ackDetails(alertId: string): Promise<AckDetails | null>;
  ack(alertId: string, now: string): Promise<boolean>;
}

export type Engine = {
  store: EngineStore;
  whatsapp: WhatsAppClient | null;
  manual?: ManualQueue;
  sendEmail: SendEmail;
  ackSecret: string;
  origin: string;
};

const RETRY_DELAYS = [MINUTE, 2 * MINUTE, 4 * MINUTE];
const ACK_LIFETIME = 7 * DAY;

async function advance(engine: Engine, parent: ParentWithContacts, now: Date, onlyId?: string) {
  const { store } = engine;
  const today = scheduledToday(now, parent.timezone, parent.checkin_time);
  if (!onlyId) await store.createCheckin(parent.id, today.toISOString(), localDate(now, parent.timezone));
  const recent = await store.checkins(parent.id, new Date(now.getTime() - DAY).toISOString());
  for (const checkin of recent) {
    if (onlyId && checkin.id !== onlyId) continue;
    const stage = nextEscalation(checkin, parent, checkin.alerts.map((alert) => alert.acknowledged_at), now);
    if (stage === "wait" || stage === "stop") continue;
    if (engine.manual && !checkin.sent_at && (stage === "reminder" || stage === "missed")) continue;
    const contacts = stage === "backup" ? parent.contacts.slice(-1) : parent.contacts;
    await store.plan(checkin, stage, contacts.map((contact) => contact.id), now.toISOString());
  }
}

function failed(job: Job, now: Date, contact: Contact | undefined, error: unknown): Completion {
  const delay = RETRY_DELAYS[job.failures];
  const message = error instanceof Error ? error.message : "Unknown send failure";
  if (delay !== undefined) return { retryAt: new Date(now.getTime() + delay).toISOString(), error: message };
  if (job.channel === "whatsapp" && contact?.email) return { fallBack: true, error: message };
  return { error: message };
}

async function send(engine: Engine, job: Job, now: Date): Promise<Completion> {
  const parent = await engine.store.parentForCheckin(job.checkin_id);
  const contact = parent?.contacts.find(({ id }) => id === job.contact_id);
  if (!parent?.active || (job.contact_id && !contact) || !await engine.store.runningJob(job, now.toISOString())) return {};
  try {
    if (job.kind === "thanks") {
      const inboundAt = new Date(job.inbound_at!);
      if (now.getTime() - inboundAt.getTime() >= DAY) return {};
      const text = templateLanguages[parent.language].thanks;
      if (!engine.manual) return { delivery: await engine.whatsapp!.sendText({ to: parent.whatsapp_number, body: text, inboundAt, now }) };
      await engine.manual.enqueue(job, now.toISOString(), { name: parent.name, phone: parent.whatsapp_number, text, language: parent.language });
      return { queued: true };
    }
    const common = { kind: job.kind, parentName: parent.name.replace(/\s+/g, " ").trim(), language: parent.language };
    const token = signAck(job.id, Math.floor((Date.parse(job.created_at) + ACK_LIFETIME) / 1000), engine.ackSecret);
    if (job.channel === "whatsapp") {
      const recipient = contact ?? parent;
      const message = { ...common, to: recipient.whatsapp_number, ...(contact ? { ackToken: token } : { checkinId: job.checkin_id }) };
      if (!engine.manual) return { delivery: await engine.whatsapp!.sendTemplate(message) };
      await engine.manual.enqueue(job, now.toISOString(), { name: recipient.name, phone: message.to, text: manualTemplate(message, engine.origin), language: parent.language });
      return { queued: true };
    }
    if (!contact?.email) return {};
    const body = templateBodies[job.kind][parent.language].replace("{{1}}", () => common.parentName);
    const delivery = await engine.sendEmail({
      id: job.id, to: contact.email, body, ackUrl: new URL(`/ack/${token}`, engine.origin).href,
      subject: parent.language === "ur" ? "خیریت — حال دریافت کریں" : "Khairyat check-in update",
      ackLabel: templateLanguages[parent.language].ack,
    });
    return delivery ? { delivery } : {};
  } catch (error) {
    return failed(job, now, contact, error);
  }
}

async function drain(engine: Engine, now: Date, checkinId?: string) {
  const stamp = now.toISOString();
  // Claim small batches so serverless ticks back off safely under provider slowness.
  for (let batch = 0; batch < 3; batch++) {
    const jobs = (await Promise.all(Array.from({ length: 5 }, () => engine.store.claim(stamp, checkinId))))
      .filter((job): job is Job => job !== null);
    if (!jobs.length) break;
    await Promise.all(jobs.map(async (job) => {
      const result = await send(engine, job, now);
      if (!result.queued) await engine.store.finish(job, stamp, result);
    }));
  }
}

export async function tick(engine: Engine, now: Date) {
  const stamp = now.toISOString();
  if (!engine.whatsapp && !engine.manual) {
    await engine.store.heartbeat(stamp, "disabled");
    return "disabled";
  }
  try {
    for (const parent of await engine.store.listParents()) await advance(engine, parent, now);
    await drain(engine, now);
    await engine.store.heartbeat(stamp, "ok");
    return "ok";
  } catch (error) {
    await engine.store.heartbeat(stamp, "error");
    throw error;
  }
}

export async function handleReply(engine: Engine, reply: Reply, now: Date) {
  if (!await engine.store.reply(reply, now.toISOString())) return false;
  if (!engine.whatsapp && !engine.manual) return true;
  const parent = await engine.store.parentForCheckin(reply.checkinId);
  if (parent?.active) await advance(engine, parent, now, reply.checkinId);
  await drain(engine, now, reply.checkinId);
  return true;
}
