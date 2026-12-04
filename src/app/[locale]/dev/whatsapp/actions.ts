"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { simulatorAllowed } from "@/lib/whatsapp/config";
import { tick } from "@/lib/whatsapp/engine";
import { MINUTE } from "@/lib/whatsapp/escalation";
import { currentSimulation } from "@/lib/whatsapp/runtime";
import { createSimulation, simulationPhones, simulatorCookie } from "@/lib/whatsapp/simulator";
import { replyPayload } from "@/lib/whatsapp/templates";
import { processWebhook } from "@/lib/whatsapp/webhook";

export async function startSimulation() {
  if (!simulatorAllowed()) notFound();
  const jar = await cookies();
  const locale = await getLocale();
  const simulation = createSimulation(jar.get(simulatorCookie)?.value, locale === "ur" ? "ur" : "en");
  if (!simulation) notFound();
  jar.set(simulatorCookie, simulation.id, { path: "/", httpOnly: true, sameSite: "lax" });
  await tick(simulation.engine, simulation.now);
  revalidatePath("/[locale]/dev/whatsapp", "page");
}

export async function jumpForward(minutes: number) {
  const simulation = await currentSimulation();
  if (!simulation || ![1, 30, 60, 120, 240].includes(minutes)) return;
  simulation.now = new Date(simulation.now.getTime() + minutes * MINUTE);
  await tick(simulation.engine, simulation.now);
  revalidatePath("/[locale]/dev/whatsapp", "page");
}

export async function tapReply(checkinId: string, answer: "fine" | "help") {
  const simulation = await currentSimulation();
  if (!simulation || (answer !== "fine" && answer !== "help") || !simulation.outbox.some((msg) => msg.checkinId === checkinId)) return;
  const message = { id: `mock-in-${randomUUID()}`, from: simulationPhones.parent.slice(1), timestamp: String(Math.floor(simulation.now.getTime() / 1000)),
    type: "button", button: { payload: replyPayload(answer, checkinId) } };
  await processWebhook(simulation.engine, { entry: [{ changes: [{ field: "messages", value: { messages: [message] } }] }] }, simulation.now);
  revalidatePath("/[locale]/dev/whatsapp", "page");
}
