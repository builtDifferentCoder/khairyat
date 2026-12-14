import { timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { runNotificationTick } from "@/lib/notifications/deliver";
import { publishGhostOutcome } from "@/lib/club/ghost-broadcast";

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
    const now = new Date();
    const counts = await runNotificationTick(db, now);
    const { error: clubError } = await db.rpc("khairyat_club_housekeeping", { p_now: new Date().toISOString() });
    if (clubError && clubError.code !== "PGRST202") return Response.json({ status: "error" }, { status: 503 });
    const { data: outcomes, error: ghostError } = await db.rpc("khairyat_ghost_sweep", { p_now: now.toISOString() });
    if (ghostError && ghostError.code !== "PGRST202") return Response.json({ status: "error" }, { status: 503 });
    if (Array.isArray(outcomes)) await Promise.allSettled(outcomes.map(({ room_id, outcome }) => publishGhostOutcome({ room: room_id, phase: outcome })));
    const { error: boardError } = await db.rpc("khairyat_board_snapshot", { p_now: now.toISOString() });
    if (boardError && boardError.code !== "PGRST202") return Response.json({ status: "error" }, { status: 503 });
    return Response.json({ status: "ok", ...counts });
  } catch {
    return Response.json({ status: "error" }, { status: 503 });
  }
}
