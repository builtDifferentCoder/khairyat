import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { ParentWithContacts } from "@/lib/dashboard/types";
import type { AckDetails, EngineStore, Job } from "./engine";

const parentFields = "id,name,active,whatsapp_number,language,timezone,checkin_time,reminder_after_min,alert_after_min,backup_after_min,contacts(id,name,whatsapp_number,email,escalation_order)";

function checked<T>({ data, error }: { data: T; error: PostgrestError | null }): T {
  if (error) throw new Error(`[whatsapp] Database request failed (${error.code})`);
  return data;
}

const ordered = (parent: ParentWithContacts) => ({ ...parent, contacts: parent.contacts.sort((a, b) => a.escalation_order - b.escalation_order || a.id.localeCompare(b.id)) });

export function createEngineStore(db: SupabaseClient, manual = false): EngineStore {
  return {
    async listParents() {
      const parents: ParentWithContacts[] = [];
      const size = 250;
      for (let start = 0; ; start += size) {
        const page = checked(await db.from("parents").select(parentFields).eq("active", true).order("id").range(start, start + size - 1)) ?? [];
        parents.push(...(page as unknown as ParentWithContacts[]).map(ordered));
        if (page.length < size) return parents;
      }
    },
    async parentForCheckin(id) {
      const row = checked(await db.from("checkins").select(`parent:parents!inner(${parentFields})`).eq("id", id).maybeSingle());
      return row ? ordered(row.parent as unknown as ParentWithContacts) : null;
    },
    async createCheckin(parentId, scheduledAt, localDay) {
      checked(await db.rpc("wa_create_checkin", { p_parent: parentId, p_scheduled: scheduledAt, p_local_day: localDay }));
    },
    async checkins(parentId, since) {
      return checked(await db.from("checkins").select("id,parent_id,scheduled_at,sent_at,replied_at,status,wa_planned,alerts(acknowledged_at)")
        .eq("parent_id", parentId).gte("scheduled_at", since).order("scheduled_at")) ?? [];
    },
    async plan(checkin, stage, contacts, now) {
      checked(await db.rpc(manual ? "wa_plan_manual" : "wa_plan", { p_id: checkin.id, p_status: checkin.status, p_stage: stage, p_contacts: contacts, p_now: now }));
    },
    async claim(now, checkinId) {
      const rows = checked(await db.rpc("wa_claim", { p_now: now, p_checkin: checkinId ?? null }));
      return (rows?.[0] as Job | undefined) ?? null;
    },
    async runningJob(job, now) {
      return checked(await db.rpc("wa_running", { p_id: job.id, p_claim: job.claim_token, p_now: now }));
    },
    async finish(job, now, outcome) {
      checked(await db.rpc("wa_finish", { p_id: job.id, p_claim: job.claim_token, p_now: now, p_result: outcome }));
    },
    async heartbeat(now, state) {
      checked(await db.from("whatsapp_heartbeats").insert({ tick_at: now, state }));
    },
    async reply(reply, now) {
      return checked(await db.rpc("wa_reply", {
        p_message: reply.id, p_checkin: reply.checkinId, p_phone: reply.phone, p_answer: reply.answer,
        p_at: reply.at, p_now: now, p_payload: reply.payload,
      }));
    },
    async log(event) {
      checked(await db.from("message_log").upsert(event, { onConflict: "event_key", ignoreDuplicates: true }));
    },
    async deliveryStatus(event, failed, now) {
      checked(await db.rpc("wa_delivery_status", { p_key: event.event_key, p_message: event.wa_message_id,
        p_payload: event.raw_payload, p_cost: event.cost_usd, p_failed: failed, p_now: now }));
    },
    async ackDetails(alertId) {
      const row = checked(await db.from("alerts")
        .select("sent_at,checkin:checkins!inner(sent_at,scheduled_at,status,parent:parents!inner(name,timezone,checkin_time,reminder_after_min,backup_after_min))")
        .eq("id", alertId).is("acknowledged_at", null).maybeSingle());
      if (!row) return null;
      const checkin = row.checkin as unknown as {
        sent_at: string | null;
        scheduled_at: string;
        status: string;
        parent: AckDetails["parent"];
      };
      return {
        sentAt: checkin.sent_at,
        scheduledAt: checkin.scheduled_at,
        alertAt: row.sent_at,
        needsHelp: checkin.status === "needs_help",
        parent: checkin.parent,
      };
    },
    async ack(alertId, now) {
      return checked(await db.rpc("wa_ack", { p_id: alertId, p_now: now }));
    },
  };
}
