import type { SupabaseClient } from "@supabase/supabase-js";
import type { ManualQueue } from "./manual";

export function createManualQueue(db: SupabaseClient): ManualQueue {
  const rpc = async (name: string, args: Record<string, unknown>) => {
    const { data, error } = await db.rpc(name, args);
    if (error) throw new Error("Manual queue database request failed");
    return data;
  };
  return {
    async enqueue(job, at, message) {
      await rpc("wa_manual_enqueue", { p_id: job.id, p_claim: job.claim_token, p_now: at,
        p_name: message.name, p_phone: message.phone, p_body: message.text, p_language: message.language });
    },
    async list(at) { return await rpc("wa_manual_list", { p_now: at }) ?? []; },
    async markSent(id, at) { return await rpc("wa_manual_mark", { p_id: id, p_now: at }); },
    async noReply(id, at) { return await rpc("wa_manual_no_reply", { p_id: id, p_now: at }); },
  };
}
