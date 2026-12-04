import { randomUUID } from "node:crypto";
import type { ParentLanguage, ParentWithContacts } from "@/lib/dashboard/types";
import { MockClient, type OutboxMessage } from "./client";
import { simulatorAllowed } from "./config";
import type { Engine } from "./engine";
import { MemoryEngineStore } from "./memory-store";
import { uuidPattern } from "./security";

export const simulatorCookie = "khairyat-wa-simulator";
export const simulationStart = "2026-12-02T04:00:00.000Z";
export const simulationPhones = { parent: "+12025550101", primary: "+12025550102", backup: "+12025550103" };

type Simulation = {
  id: string; language: ParentLanguage; engine: Engine; store: MemoryEngineStore; outbox: OutboxMessage[]; now: Date; lastUsed: number;
};

const shared = globalThis as typeof globalThis & { khairyatSimulations?: Map<string, Simulation> };
const sessions = shared.khairyatSimulations ??= new Map<string, Simulation>();

export function createSimulation(previousId?: string, language: ParentLanguage = "en") {
  if (!simulatorAllowed()) return null;
  const now = Date.now();
  for (const [id, session] of sessions) if (now - session.lastUsed > 2 * 3_600_000 || id === previousId) sessions.delete(id);
  if (sessions.size >= 100) sessions.delete(sessions.keys().next().value!);
  const id = randomUUID();
  const parentId = randomUUID();
  const parent: ParentWithContacts = {
    id: parentId, account_id: randomUUID(), name: language === "ur" ? "امی" : "Mom", whatsapp_number: simulationPhones.parent,
    language, timezone: "Asia/Karachi", checkin_time: "09:00", active: true,
    reminder_after_min: 120, alert_after_min: 240, backup_after_min: 300,
    contacts: [
      { id: randomUUID(), parent_id: parentId, name: "Sara", whatsapp_number: simulationPhones.primary, email: "sara@example.test", escalation_order: 1 },
      { id: randomUUID(), parent_id: parentId, name: "Bilal", whatsapp_number: simulationPhones.backup, email: "bilal@example.test", escalation_order: 2 },
    ],
  };
  const store = new MemoryEngineStore([parent]);
  const outbox: OutboxMessage[] = [];
  const engine: Engine = {
    store, whatsapp: new MockClient(outbox), ackSecret: randomUUID(), origin: "http://localhost",
    async sendEmail(message) {
      const payload = { id: `mock-email-${randomUUID()}`, to: message.to, body: message.body, kind: "email" as const, ackToken: message.ackUrl.split("/").at(-1) };
      outbox.push(payload);
      return { id: payload.id, payload, cost: 0 };
    },
  };
  const simulation = { id, language, store, outbox, engine, now: new Date(simulationStart), lastUsed: now };
  sessions.set(id, simulation);
  return simulation;
}

export function getSimulation(id?: string) {
  if (!simulatorAllowed() || !id || !uuidPattern.test(id)) return null;
  const simulation = sessions.get(id);
  if (!simulation || Date.now() - simulation.lastUsed > 2 * 3_600_000) return null;
  simulation.lastUsed = Date.now();
  return simulation;
}
