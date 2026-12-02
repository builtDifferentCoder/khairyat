import { z } from "zod";
import { handleReply, type Engine } from "./engine";
import { uuidPattern } from "./security";

const webhook = z.object({ entry: z.array(z.object({ changes: z.array(z.object({
  field: z.string(), value: z.looseObject({ metadata: z.object({ phone_number_id: z.string() }).optional(),
    messages: z.array(z.unknown()).optional(), statuses: z.array(z.unknown()).optional() }),
})) })) });
const message = z.object({ id: z.string().min(1), from: z.string().regex(/^\d{7,15}$/).optional(), timestamp: z.string().regex(/^\d{10}$/),
  type: z.string(), button: z.object({ payload: z.string() }).optional(),
  interactive: z.object({ button_reply: z.object({ id: z.string() }).optional() }).optional() });
const deliveryStatus = z.object({ id: z.string().min(1), status: z.string().min(1), timestamp: z.string().min(1),
  pricing: z.object({ billable: z.boolean().optional(), cost_usd: z.number().nonnegative().optional() }).optional() });

export async function processWebhook(engine: Engine, payload: unknown, now: Date, phoneId?: string) {
  const parsed = webhook.safeParse(payload);
  if (!parsed.success) return false;
  for (const entry of parsed.data.entry) {
    for (const { field, value } of entry.changes) {
      if (field !== "messages" || (phoneId && value.metadata?.phone_number_id !== phoneId)) continue;
      for (const raw of value.messages ?? []) {
        const inbound = message.safeParse(raw);
        if (!inbound.success) continue;
        const incoming = inbound.data;
        const button = incoming.type === "button" ? incoming.button?.payload : incoming.type === "interactive" ? incoming.interactive?.button_reply?.id : undefined;
        const [answer, checkinId, extra] = button?.split(":") ?? [];
        if ((answer === "fine" || answer === "help") && uuidPattern.test(checkinId) && extra === undefined && incoming.from && engine.whatsapp) {
          await handleReply(engine, { id: incoming.id, checkinId, phone: `+${incoming.from}`, answer,
            at: new Date(Number(incoming.timestamp) * 1000).toISOString(), payload: raw }, now);
        } else {
          await engine.store.log({ event_key: `in:${incoming.id}`, direction: "in", wa_message_id: incoming.id, raw_payload: raw, cost_usd: 0 });
        }
      }
      for (const raw of value.statuses ?? []) {
        const event = deliveryStatus.safeParse(raw);
        if (!event.success) continue;
        const { id, status, timestamp, pricing } = event.data;
        await engine.store.deliveryStatus({ event_key: `status:${id}:${status}:${timestamp}`, direction: "out", wa_message_id: id,
          raw_payload: raw, cost_usd: pricing?.cost_usd ?? (pricing?.billable === false ? 0 : null) }, status === "failed", now.toISOString());
      }
    }
  }
  return true;
}
