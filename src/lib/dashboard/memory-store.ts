import { randomUUID } from "node:crypto";
import { buildNewAccount } from "./account";
import { canAddContact, canAddParent } from "./limits";
import { DEFAULT_TIMINGS } from "./schemas";
import {
  PlanLimitError,
  type Account,
  type AlertRow,
  type Checkin,
  type DashboardStore,
  type ParentWithContacts,
} from "./types";

/**
 * In-memory store for the end-to-end tests only (see src/lib/auth/test-mode.ts).
 * Never used in production. Mirrors the database's plan-limit triggers.
 */

type Data = {
  account: Account | null;
  parents: ParentWithContacts[];
  checkins: Checkin[];
  alerts: AlertRow[];
};

const g = globalThis as typeof globalThis & { __khairyatMemory?: Map<string, Data> };
const db = (g.__khairyatMemory ??= new Map<string, Data>());

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Users whose email starts with "demo" get a week of history, for the dashboard snapshots. */
function seedDemo(user: { id: string; email: string }, now: Date): Data {
  const account: Account = { id: randomUUID(), ...buildNewAccount(user, "PK", now), plan: "family" };
  const parentId = randomUUID();
  const contacts = [
    { name: "Sara", whatsapp_number: "+447911123456", email: "sara@example.com" },
    { name: "Bilal", whatsapp_number: "+923001234568", email: null },
    { name: "Khalid (neighbour)", whatsapp_number: "+923001234569", email: null },
  ].map((c, i) => ({ id: randomUUID(), parent_id: parentId, escalation_order: i + 1, ...c }));
  const parent: ParentWithContacts = {
    id: parentId,
    account_id: account.id,
    name: user.email.startsWith("demo-ur") ? "امی" : "Mom",
    whatsapp_number: "+923001234567",
    language: "ur",
    timezone: "Asia/Karachi",
    checkin_time: "09:00",
    ...DEFAULT_TIMINGS,
    active: true,
    contacts,
  };
  // 09:00 Karachi = 04:00 UTC. Replies a few minutes later; 3 days ago was missed.
  const minutesLate = [4, 12, 0, 7, 15, 2, 12];
  const checkins: Checkin[] = minutesLate.map((late, i) => {
    const day = new Date(now.getTime() - (6 - i) * DAY);
    const scheduled = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 4, 0));
    const missed = i === 3;
    return {
      id: randomUUID(),
      parent_id: parentId,
      scheduled_at: scheduled.toISOString(),
      sent_at: scheduled.toISOString(),
      status: missed ? "missed" : "replied_ok",
      replied_at: missed ? null : new Date(scheduled.getTime() + late * 60 * 1000).toISOString(),
    };
  });
  const missed = checkins[3];
  const alertAt = new Date(new Date(missed.scheduled_at).getTime() + 4 * HOUR).toISOString();
  const alerts: AlertRow[] = [
    { id: randomUUID(), parent_id: parentId, contact_name: "Sara", channel: "whatsapp", sent_at: alertAt, acknowledged_at: alertAt },
    { id: randomUUID(), parent_id: parentId, contact_name: "Sara", channel: "email", sent_at: alertAt, acknowledged_at: null },
  ];
  return { account, parents: [parent], checkins, alerts };
}

export function createMemoryStore(user: { id: string; email: string }, now: Date): DashboardStore {
  function data(): Data {
    let d = db.get(user.id);
    if (!d) {
      d = user.email.startsWith("demo")
        ? seedDemo(user, now)
        : { account: null, parents: [], checkins: [], alerts: [] };
      db.set(user.id, d);
    }
    return d;
  }
  const findParent = (id: string) => data().parents.find((p) => p.id === id);
  const findContact = (id: string) => data().parents.flatMap((p) => p.contacts).find((c) => c.id === id);

  return {
    async getAccount() {
      return data().account;
    },
    async createAccount(row) {
      const d = data();
      d.account ??= { id: randomUUID(), ...row };
      return d.account;
    },
    async setPlan(plan) {
      const d = data();
      if (d.account) d.account.plan = plan;
    },
    async listParents() {
      return structuredClone(data().parents).map((p) => ({
        ...p,
        contacts: p.contacts.sort((a, b) => a.escalation_order - b.escalation_order),
      }));
    },
    async addParent(accountId, input) {
      const d = data();
      if (!canAddParent(d.account?.plan ?? null, d.parents.length)) throw new PlanLimitError("parents");
      const parent: ParentWithContacts = {
        id: randomUUID(),
        account_id: accountId,
        ...input,
        ...DEFAULT_TIMINGS,
        active: true,
        contacts: [],
      };
      d.parents.push(parent);
      return structuredClone({ ...parent, contacts: undefined });
    },
    async updateParent(parentId, input) {
      const p = findParent(parentId);
      if (!p) return false;
      Object.assign(p, input);
      return true;
    },
    async addContact(parentId, input, order) {
      const p = findParent(parentId);
      if (!p) throw new Error("not found");
      if (!canAddContact(data().account?.plan ?? null, p.contacts.length)) throw new PlanLimitError("contacts");
      p.contacts.push({ id: randomUUID(), parent_id: parentId, escalation_order: order, ...input });
    },
    async updateContact(contactId, input) {
      const c = findContact(contactId);
      if (!c) return false;
      Object.assign(c, input);
      return true;
    },
    async deleteContact(contactId) {
      for (const p of data().parents) {
        const before = p.contacts.length;
        p.contacts = p.contacts.filter((c) => c.id !== contactId);
        if (p.contacts.length !== before) return true;
      }
      return false;
    },
    async setContactOrder(parentId, orderedIds) {
      const p = findParent(parentId);
      if (!p) return;
      for (const c of p.contacts) c.escalation_order = orderedIds.indexOf(c.id) + 1;
    },
    async checkinsSince(parentIds, sinceIso) {
      return data().checkins.filter((c) => parentIds.includes(c.parent_id) && c.scheduled_at >= sinceIso);
    },
    async recentAlerts(parentIds, limit) {
      return data()
        .alerts.filter((a) => parentIds.includes(a.parent_id))
        .sort((a, b) => (b.sent_at ?? "").localeCompare(a.sent_at ?? ""))
        .slice(0, limit);
    },
    async deleteAccount() {
      db.delete(user.id);
    },
  };
}
