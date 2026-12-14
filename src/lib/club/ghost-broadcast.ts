import { supabasePublicEnv, supabaseServiceKey } from "@/lib/supabase/config";
import { z } from "zod";
import { ghostOutcome } from "./ghost-model";

export async function broadcastGhost(room: string, event: string, payload: unknown, deadline?: number) {
  const config = supabasePublicEnv();
  const secret = supabaseServiceKey();
  const remaining = deadline === undefined ? 3_000 : Math.min(3_000, deadline - Date.now());
  if (!config || !secret || remaining <= 0) return false;
  try {
    const response = await fetch(new URL("/realtime/v1/api/broadcast", config.url), {
      method: "POST",
      headers: { apikey: secret, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ topic: `ghost:${room}`, event, payload, private: true }] }),
      signal: AbortSignal.timeout(remaining),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function publishGhostOutcome(input: unknown) {
  const result = z.object({ room: z.uuid(), phase: ghostOutcome }).safeParse(input);
  if (result.success) await broadcastGhost(result.data.room, "outcome", { phase: result.data.phase }, Date.now() + 1_000);
}
