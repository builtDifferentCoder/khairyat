"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { AdminResult } from "@/app/actions/admin";
import { clubModeration, recordTestClubModeration } from "@/lib/admin/club";
import { canDeleteAdminUser } from "@/lib/admin/data";
import { getAdminContext, type AdminContext } from "@/lib/auth/admin";

const moderation = z.object({
  member: z.uuid().nullable(), report: z.uuid().nullable(), week: z.iso.date().nullable(), operation: clubModeration,
  note: z.string().trim().min(1).max(500), days: z.coerce.number().int().min(1).max(3650).nullable(),
});

async function banAccount(context: Extract<AdminContext, { test: false }>, member: string, note: string) {
  const db = context.db;
  const { data, error } = await db.auth.admin.getUserById(member);
  const user = data?.user;
  if (error || !user || !await canDeleteAdminUser(context, { id: member, email: user.email ?? null, joined_at: user.created_at })) return false;
  const audit = await db.from("admin_audit_log").insert({
    actor_id: context.user.id, actor_email: context.user.email, action: "club-account-ban", target: member, note,
  }).select("id").single();
  if (audit.error || !audit.data) return false;
  let succeeded = false;
  try {
    const result = await db.auth.admin.updateUserById(member, { ban_duration: "876000h" });
    succeeded = !result.error;
  } finally {
    await db.from("admin_audit_log").update({ result: succeeded ? "succeeded" : "failed" }).eq("id", audit.data.id);
  }
  return succeeded;
}

export async function moderateClub(_state: AdminResult, form: FormData): Promise<AdminResult> {
  const parsed = moderation.safeParse({
    member: form.get("member") || null, report: form.get("report") || null, week: form.get("week") || null,
    operation: form.get("operation"), note: form.get("note"),
    days: form.get("operation") === "suspend" ? form.get("days") || null : null,
  });
  if (!parsed.success) return { status: "invalid" };
  const { member, report, operation, days, note, week } = parsed.data;
  if ((operation === "dismiss" && !report) || (operation !== "dismiss" && !member) ||
    (operation === "suspend" && !days) || (operation === "ban-account" && form.get("confirm") !== "on")) return { status: "invalid" };

  try {
    const context = await getAdminContext();
    if (!context || member === context.user.id) return { status: "invalid" };
    if (context.test) {
      if (!recordTestClubModeration(context, member, report, operation, note, days)) return { status: "invalid" };
    } else {
      if (operation === "ban-account" && member) {
        if (report) {
          const target = await context.db.from("club_reports").select("id").eq("id", report)
            .eq("reported_member_id", member).eq("status", "open").maybeSingle();
          if (target.error || !target.data) return { status: "invalid" };
        }
        const target = await context.db.from("club_members").select("user_id").eq("user_id", member).maybeSingle();
        if (target.error || !target.data || !await banAccount(context, member, note)) return { status: "failed" };
      }
      const params = {
        p_actor: context.user.id, p_email: context.user.email, p_member: member, p_report: report, p_operation: operation,
        p_days: days, p_note: note, p_week: week, p_now: context.now.toISOString(),
      };
      let result = await context.db.rpc("khairyat_club_admin_moderate", params);
      if (operation === "ban-account" && report && !result.error && result.data === "invalid") {
        // The Supabase account is already banned. Also apply Club restrictions if someone resolved the report concurrently.
        result = await context.db.rpc("khairyat_club_admin_moderate", { ...params, p_report: null });
      }
      if (result.error) return { status: "failed" };
      if (result.data !== "saved") return { status: "invalid" };
    }
  } catch {
    return { status: "failed" };
  }
  refresh();
  return { status: "saved" };
}
