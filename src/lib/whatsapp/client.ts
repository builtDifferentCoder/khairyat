import { randomUUID } from "node:crypto";
import { DAY } from "./escalation";
import { replyPayload, templateBodies, templateLanguages, templateNames, type TemplateMessage } from "./templates";

export type TextMessage = { to: string; body: string; inboundAt: Date; now: Date };
export type Delivery = { id: string; payload: unknown; cost: number | null };

export interface WhatsAppClient {
  sendTemplate(message: TemplateMessage): Promise<Delivery>;
  sendText(message: TextMessage): Promise<Delivery>;
}

function validateWindow(message: TextMessage) {
  const elapsed = message.now.getTime() - message.inboundAt.getTime();
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= DAY) throw new Error("WhatsApp text window closed");
}

export class MetaCloudClient implements WhatsAppClient {
  constructor(private readonly config: { token: string; phoneId: string; version: string }, private readonly request = fetch) {}

  async sendTemplate(message: TemplateMessage) {
    const buttons = message.checkinId
      ? (["fine", "help"] as const).map((answer, index) => ({
        type: "button", sub_type: "quick_reply", index: String(index),
        parameters: [{ type: "payload", payload: replyPayload(answer, message.checkinId) }],
      }))
      : [{ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: message.ackToken }] }];
    return this.send(message.to, {
      type: "template",
      template: {
        name: templateNames[message.kind], language: { code: templateLanguages[message.language].code },
        components: [{ type: "body", parameters: [{ type: "text", text: message.parentName }] }, ...buttons],
      },
    });
  }

  async sendText(message: TextMessage) {
    validateWindow(message);
    return this.send(message.to, { type: "text", text: { body: message.body, preview_url: false } });
  }

  private async send(to: string, message: object): Promise<Delivery> {
    const { version, phoneId, token } = this.config;
    const response = await this.request(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: to.replace(/^\+/, ""), ...message }),
      signal: AbortSignal.timeout(8_000),
    });
    const data = await response.json();
    const id = data.messages?.[0]?.id;
    if (!response.ok || typeof id !== "string") throw new Error(`Meta send failed (${response.status}${typeof data.error?.code === "number" ? `/${data.error.code}` : ""})`);
    return { id, payload: data, cost: null };
  }
}

export type OutboxMessage = {
  id: string; to: string; kind: TemplateMessage["kind"] | "thanks" | "email"; body: string; checkinId?: string; ackToken?: string;
};

export class MockClient implements WhatsAppClient {
  constructor(private readonly outbox: OutboxMessage[]) {}

  async sendTemplate(message: TemplateMessage) {
    return this.record({
      to: message.to, kind: message.kind, checkinId: message.checkinId, ackToken: message.ackToken,
      body: templateBodies[message.kind][message.language].replace("{{1}}", () => message.parentName),
    });
  }

  async sendText(message: TextMessage) {
    validateWindow(message);
    return this.record({ to: message.to, kind: "thanks", body: message.body });
  }

  private record(message: Omit<OutboxMessage, "id">): Delivery {
    const id = `mock-${randomUUID()}`;
    const payload = { id, ...message };
    this.outbox.push(payload);
    return { id, payload, cost: 0 };
  }
}

export type EmailMessage = { id: string; to: string; body: string; subject: string; ackUrl: string; ackLabel: string };
export type SendEmail = (message: EmailMessage) => Promise<Delivery | null>;

export function resendEmail(key?: string, request = fetch): SendEmail {
  return async (message) => {
    if (!key) return null;
    const res = await request("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": message.id },
      body: JSON.stringify({ from: "Khairyat <alerts@khairyat.com>", to: [message.to], subject: message.subject, text: `${message.body}\n\n${message.ackLabel}\n${message.ackUrl}` }),
      signal: AbortSignal.timeout(8_000),
    });
    const data = await res.json();
    if (!res.ok || typeof data.id !== "string") throw new Error(`Resend send failed (${res.status})`);
    return { id: data.id, payload: data, cost: null };
  };
}
