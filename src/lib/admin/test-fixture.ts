import { buildNewAccount } from "@/lib/dashboard/account";
import type { ParentWithContacts } from "@/lib/dashboard/types";
import type { Engine, Job, Reply } from "@/lib/whatsapp/engine";
import { tick } from "@/lib/whatsapp/engine";
import { MemoryEngineStore } from "@/lib/whatsapp/memory-store";
import type { ManualQueue, ManualQueueItem } from "@/lib/whatsapp/manual";
import type { AccountDetail, AdminStore, WaitlistEntry } from "./store";

const accountId = "67d012e9-2cc9-4974-be6c-d6f646e2e4f3";
const parentId = "baedbcba-64b2-4fcc-b0f4-77be012ceae8";
const start = "2026-12-02T04:00:00.000Z";

class PilotMemoryStore extends MemoryEngineStore {
  async reply(reply: Reply, now: string) {
    const row = this.rows.find(({ id }) => id === reply.checkinId);
    if (reply.id.startsWith("manual:") && (!row?.sent_at || row.status === (reply.answer === "fine" ? "replied_ok" : "needs_help"))) return false;
    return super.reply(reply, now);
  }
}

export async function createPilotFixture() {
  const now = new Date(start);
  const parent: ParentWithContacts = {
    id: parentId, account_id: accountId, name: "Ammi", whatsapp_number: "+12025550101", language: "en", timezone: "Asia/Karachi",
    checkin_time: "09:00", active: true, reminder_after_min: 120, alert_after_min: 240, backup_after_min: 300,
    contacts: [{ id: "contact", parent_id: parentId, name: "Sara", whatsapp_number: "+12025550102", email: "sara@example.test", escalation_order: 1 }],
  };
  const store = new PilotMemoryStore([parent]);
  const pending = new Map<string, { job: Job; item: ManualQueueItem }>();
  const noReply = new Map<string, string>();
  const queue: ManualQueue = {
    async enqueue(job, at, message) {
      const stored = store.jobs.find(({ id }) => id === job.id)!;
      stored.lease = Infinity;
      pending.set(job.id, { job, item: { ...message, id: job.id, checkinId: job.checkin_id, kind: job.kind, createdAt: at } });
    },
    async list(at) {
      const entries = await Promise.all([...pending.values()].map(async ({ job, item }) => await store.runningJob(job, at) ? item : null));
      return entries.filter((item) => item !== null);
    },
    async markSent(id, at) {
      const entry = pending.get(id);
      if (!entry || !await store.runningJob(entry.job, at) || !pending.delete(id)) return false;
      await store.finish(entry.job, at, { delivery: { id: `manual:${id}`, cost: 0, payload: { source: "manual" } } });
      return true;
    },
    async noReply(id, at) {
      if (!store.rows.some((row) => row.id === id && row.sent_at && ["sent", "reminded", "missed"].includes(row.status))) return false;
      noReply.set(id, at);
      return true;
    },
  };
  const engine: Engine = { store, manual: queue, whatsapp: null, ackSecret: "local-pilot-fixture", origin: "http://localhost:3100", sendEmail: async () => null };
  const account: AccountDetail = { ...buildNewAccount({ id: "pilot", email: "sara@example.test" }, "PK", now), id: accountId, name: "Sara", plan: "family", created_at: start, parents: [parent] };
  const waitlist: WaitlistEntry[] = [{ id: "entry", name: "Hassan", email: "hassan@example.test", whatsapp_number: "+12025550103", payer_country: "GB", parent_city: "Karachi", created_at: start }];
  const admin: AdminStore = {
    async overview() {
      const statuses = Object.fromEntries(store.rows.map((row) => [row.status, 1]));
      return { accounts: 1, activeParents: 1, statuses, openAlerts: 0, failedSends: 0, monthlyCost: 0 };
    },
    async accounts(page) { return page === 1 ? [account] : []; },
    async account(id) { return id === accountId ? account : null; },
    async waitlist(page) { return page === 1 ? waitlist : []; },
    async *exportWaitlist() { yield* waitlist; },
    async today() { return store.rows.map((row) => ({ ...row, manual_no_reply_at: noReply.get(row.id) ?? null, parent })); },
  };
  await tick(engine, now);
  return { admin, engine, now, test: true as const };
}

const shared = globalThis as typeof globalThis & { khairyatPilotFixtures?: Map<string, ReturnType<typeof createPilotFixture>> };
export function pilotFixture(key: string): ReturnType<typeof createPilotFixture> {
  const fixtures = shared.khairyatPilotFixtures ??= new Map<string, ReturnType<typeof createPilotFixture>>();
  const existing = fixtures.get(key);
  if (existing) return existing;
  const fixture = createPilotFixture();
  fixtures.set(key, fixture);
  return fixture;
}
