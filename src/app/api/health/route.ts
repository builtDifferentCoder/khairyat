import { healthResponse } from "@/lib/monitoring/health";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export function GET() {
  return healthResponse(async () => {
    const db = createSupabaseAdminClient();
    if (!db) return null;
    const { data, error } = await db.from("whatsapp_heartbeats").select("tick_at")
      .order("tick_at", { ascending: false }).limit(1).abortSignal(AbortSignal.timeout(3_000)).maybeSingle();
    if (error) return null;
    return data?.tick_at ?? null;
  }, new Date());
}
