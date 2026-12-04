"use server";

import { localTime } from "@/lib/dashboard/status";
import { engineContext } from "@/lib/whatsapp/runtime";
import { verifyAck } from "@/lib/whatsapp/security";

export async function confirmAck(token: string): Promise<{ status: "confirmed"; time: string } | { status: "unavailable" }> {
  const context = await engineContext();
  if (!context) return { status: "unavailable" };
  const { engine, now } = context;
  const alert = verifyAck(token, now, engine.ackSecret);
  if (!alert) return { status: "unavailable" };
  const details = await engine.store.ackDetails(alert);
  if (!details || !await engine.store.ack(alert, now.toISOString())) return { status: "unavailable" };
  return { status: "confirmed", time: localTime(now, details.parent.timezone) };
}
