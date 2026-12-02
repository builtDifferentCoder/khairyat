import { tick } from "@/lib/whatsapp/engine";
import { engineContext } from "@/lib/whatsapp/runtime";
import { secretMatches } from "@/lib/whatsapp/security";

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new Response(null, { status: 401 });
  const context = await engineContext();
  if (!context) return Response.json({ state: "unavailable" }, { status: 503 });
  try {
    return Response.json({ state: await tick(context.engine, context.now) });
  } catch (error) {
    console.error("[whatsapp] Tick failed:", error);
    return Response.json({ state: "error" }, { status: 500 });
  }
}
