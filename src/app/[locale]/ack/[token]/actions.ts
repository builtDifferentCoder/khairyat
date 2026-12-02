"use server";

import { engineContext } from "@/lib/whatsapp/runtime";
import { verifyAck } from "@/lib/whatsapp/security";

export async function confirmAck(token: string): Promise<"confirmed" | "unavailable"> {
  const context = await engineContext();
  if (!context) return "unavailable";
  const { engine, now } = context;
  const alert = verifyAck(token, now, engine.ackSecret);
  if (!alert) return "unavailable";
  return await engine.store.ack(alert, now.toISOString()) ? "confirmed" : "unavailable";
}
