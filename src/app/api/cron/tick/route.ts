import { timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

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
  return Response.json({ status: "ok" });
}
