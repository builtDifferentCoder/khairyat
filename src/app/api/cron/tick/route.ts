import { timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { runNotificationTick } from "@/lib/notifications/deliver";

export const maxDuration = 55;

export async function POST(request: Request) {
  const expected = Buffer.from(process.env.CRON_SECRET ?? "");
  const received = Buffer.from(request.headers.get("x-cron-secret") ?? "");
  if (!expected.length || expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return new Response(null, { status: 401 });
  }
  const db = createSupabaseAdminClient();
  if (!db) return Response.json({ status: "unavailable" }, { status: 503 });
  const { error } = await db.from("heartbeats").insert({});
  if (error) return Response.json({ status: "error" }, { status: 503 });
  try {
    const counts = await runNotificationTick(db, new Date());
    const { error: clubError } = await db.rpc("khairyat_club_housekeeping", { p_now: new Date().toISOString() });
    if (clubError && clubError.code !== "PGRST202") return Response.json({ status: "error" }, { status: 503 });
    return Response.json({ status: "ok", ...counts });
  } catch {
    return Response.json({ status: "error" }, { status: 503 });
  }
}
