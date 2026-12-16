import { limitedJson } from "@/lib/security";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

// The random per-attempt ID travels only inside the encrypted push.
// Accept one acknowledgement without requiring an active sign-in.
export async function POST(request: Request) {
  const parsed = z.object({ receipt: z.uuid(), result: z.enum(["shown", "fallback", "failed"]) })
    .safeParse(await limitedJson(request));
  if (!parsed.success) return new Response(null, { status: 400 });
  const db = createSupabaseAdminClient();
  if (!db) return new Response(null, { status: 503 });
  const { error } = await db.from("push_deliveries")
    .update({ display_result: parsed.data.result, display_at: new Date().toISOString() })
    .eq("id", parsed.data.receipt).is("display_at", null)
    .gt("sent_at", new Date(Date.now() - 86400000).toISOString());
  return new Response(null, { status: error ? 503 : 204 });
}
