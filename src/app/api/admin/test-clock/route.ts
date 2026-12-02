import { z } from "zod";
import { getAdminContext } from "@/lib/admin/session";
import { tick } from "@/lib/whatsapp/engine";
import { MINUTE } from "@/lib/whatsapp/escalation";

export async function POST(request: Request) {
  if (process.env.E2E_ADMIN_OPS !== "1" || process.env.VERCEL || process.env.VERCEL_ENV) return new Response(null, { status: 404 });
  const context = await getAdminContext();
  if (!context?.test) return new Response(null, { status: 404 });
  const amount = z.number().int().min(1).max(300).safeParse(await request.json().catch(() => null));
  if (!amount.success) return new Response(null, { status: 400 });
  context.now.setTime(context.now.getTime() + amount.data * MINUTE);
  await tick(context.engine, context.now);
  return new Response(null, { status: 204 });
}
