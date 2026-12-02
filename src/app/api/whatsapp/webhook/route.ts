import { engineContext } from "@/lib/whatsapp/runtime";
import { secretMatches, verifySignature } from "@/lib/whatsapp/security";
import { processWebhook } from "@/lib/whatsapp/webhook";

export const maxDuration = 60;

export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const challenge = query.get("hub.challenge");
  if (query.get("hub.mode") !== "subscribe" || !challenge || !secretMatches(query.get("hub.verify_token"), process.env.WHATSAPP_VERIFY_TOKEN)) {
    return new Response(null, { status: 403 });
  }
  return new Response(challenge, { headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const body = new Uint8Array(await request.arrayBuffer());
  if (!verifySignature(body, request.headers.get("x-hub-signature-256"), process.env.WHATSAPP_APP_SECRET)) {
    return new Response(null, { status: 403 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return new Response(null, { status: 400 });
  }
  const context = await engineContext();
  if (!context) return new Response(null, { status: 503 });
  const phoneId = process.env.WHATSAPP_MODE === "meta" ? process.env.WHATSAPP_PHONE_NUMBER_ID : undefined;
  return new Response(null, { status: await processWebhook(context.engine, payload, context.now, phoneId) ? 200 : 400 });
}
