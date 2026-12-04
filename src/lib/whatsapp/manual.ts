import { createTranslator } from "next-intl";
import en from "../../../messages/en.json";
import ur from "../../../messages/ur.json";
import type { Engine, Job } from "./engine";
import { handleReply } from "./engine";
import { MINUTE } from "./escalation";
import { templateBodies, templateLanguages, type TemplateMessage } from "./templates";

export type ManualMessage = { name: string; phone: string; text: string; language: TemplateMessage["language"] };
export type ManualQueueItem = ManualMessage & { id: string; checkinId: string; kind: Job["kind"]; createdAt: string };

export interface ManualQueue {
  enqueue(job: Job, at: string, message: ManualMessage): Promise<void>;
  list(at: string): Promise<ManualQueueItem[]>;
  markSent(id: string, at: string): Promise<boolean>;
  noReply(id: string, at: string): Promise<boolean>;
}

export function manualTemplate(message: TemplateMessage, origin: string) {
  const language = templateLanguages[message.language];
  const t = createTranslator({ locale: message.language, messages: message.language === "ur" ? ur : en, namespace: "admin" });
  if (message.kind === "checkin") return t("manualCheckin", { name: message.parentName });
  if (message.kind === "missed" && message.ackToken) {
    const path = message.language === "ur" ? "/ur/ack/" : "/ack/";
    return t("manualAlert", { name: message.parentName, link: new URL(path + message.ackToken, origin).href });
  }
  const body = templateBodies[message.kind][message.language].replace("{{1}}", () => message.parentName);
  if (message.ackToken) return `${body}\n\n${language.ack}\n${new URL(`/ack/${message.ackToken}`, origin).href}`;
  return `${body}\n\n${language.buttons.join(" / ")}`;
}

export function whatsappLink(phone: string, text: string) {
  const link = new URL(phone.replace(/\D/g, ""), "https://wa.me/");
  link.searchParams.set("text", text);
  return link.href;
}

export async function recordManualReply(engine: Engine, checkinId: string, answer: "fine" | "help" | "none", now: Date) {
  if (!engine.manual) return false;
  const parent = await engine.store.parentForCheckin(checkinId);
  if (!parent?.active) return false;
  if (answer === "none") return engine.manual.noReply(checkinId, now.toISOString());
  // Identical submissions in the same minute use one inbound event. The normal
  // reply transaction also ignores repeats of an already recorded answer.
  return handleReply(engine, {
    id: `manual:${checkinId}:${answer}:${Math.floor(now.getTime() / MINUTE)}`,
    checkinId, phone: parent.whatsapp_number, answer, at: now.toISOString(), payload: { source: "manual", answer },
  }, now);
}
