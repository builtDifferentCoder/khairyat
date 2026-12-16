import { limitedText } from "@/lib/security";
import { z } from "zod";
import { verifiedDelivery } from "@/lib/notifications/status";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const event = z.object({
  type: z.enum(["email.delivered", "email.bounced"]),
  created_at: z.string().optional(),
  data: z.object({ email_id: z.uuid() }),
});

export async function POST(request: Request) {
  const body = await limitedText(request, 256 * 1024);
  if (body === null) return new Response(null, {status:413});
  if (!verifiedDelivery(request.headers, body, process.env.RESEND_WEBHOOK_SECRET ?? "", Date.now())) {
    return new Response(null, { status: 401 });
  }
  let payload: unknown;
  try { payload = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  const parsed = event.safeParse(payload);
  if (!parsed.success) return new Response(null, { status: 204 });
  const { type, data } = parsed.data;
  const db = createSupabaseAdminClient();
  if (!db) return new Response(null, { status: 503 });
  const status = type === "email.delivered" ? "delivered" : "bounced";
  const result = await db.from("people").update({ delivery_status: status })
    .eq("mail_id", data.email_id).neq("delivery_status", "bounced").select("id").maybeSingle();
  // A fast callback can arrive before the worker has saved the provider ID.
  const early = !result.data && parsed.data.created_at &&
    Math.abs(Date.now() - Date.parse(parsed.data.created_at)) < 10_000;
  return new Response(null, { status: result.error || early ? 503 : 204 });
}
