"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminFixture, canDeleteAdminUser, getUserDetail } from "@/lib/admin/data";
import { adminUsersUrl, type AdminUserFilters } from "@/lib/admin/users-url";
import { getAdminContext, type AdminContext } from "@/lib/auth/admin";
import { localDay } from "@/lib/checkin/schedule";
import { notifyDevices } from "@/lib/notifications/deliver";
import messages from "../../../messages/en.json";

const userAction = z.enum(["test-push", "pause", "resume", "delete-user"]);
type AuditAction = z.infer<typeof userAction>;
export type AdminResult = { status: "idle" | "invalid" | "failed" | "saved" };

async function withAudit(context: Extract<AdminContext, { test: false }>, action: AuditAction, target: string, perform: () => Promise<boolean>) {
  const db = context.db;
  const { data, error } = await db.from("admin_audit_log").insert({
    actor_id: context.user.id, actor_email: context.user.email, action, target,
  }).select("id").single();
  if (error || !data) return false;
  let succeeded = false;
  try {
    succeeded = await perform();
  } finally {
    await db.from("admin_audit_log").update({ result: succeeded ? "succeeded" : "failed" }).eq("id", data.id);
  }
  return succeeded;
}

export async function manageUser(filters: AdminUserFilters | undefined, _state: AdminResult, form: FormData): Promise<AdminResult> {
  const operation = userAction.safeParse(form.get("operation"));
  const id = z.uuid().safeParse(form.get("user_id"));
  if (!operation.success || !id.success) return { status: "invalid" };
  const action = operation.data;
  const userId = id.data;
  const pauseValue = z.iso.date().safeParse(form.get("until"));
  try {
    const context = await getAdminContext();
    if (!context) return { status: "failed" };
    const target = await getUserDetail(context, userId);
    if (!target) return { status: "failed" };
    if (action === "delete-user" && (form.get("confirm") !== target.user.email || !await canDeleteAdminUser(context, target.user))) {
      return { status: "invalid" };
    }
    if (action === "pause" && (!target.profile || !pauseValue.success ||
      pauseValue.data < localDay(context.now, target.profile.timezone))) return { status: "invalid" };
    const until = action === "pause" && pauseValue.success ? pauseValue.data : null;

    if (context.test) {
      const fixture = adminFixture(context);
      const row = fixture.users.find(({ id: candidate }) => candidate === userId);
      if (!row) return { status: "failed" };
      if (action === "pause" || action === "resume") {
        row.status = until ? "paused" : "active";
        if (until) fixture.pauseUntil.set(userId, until);
        else fixture.pauseUntil.delete(userId);
      }
      if (action === "delete-user") fixture.users = fixture.users.filter(({ id: candidate }) => candidate !== userId);
    } else {
      const db = context.db;
      const succeeded = await withAudit(context, action, userId, async () => {
        if (action === "pause" || action === "resume") {
          if (!target.profile) return false;
          const { error } = await db.rpc("khairyat_save_profile", {
            p_user: userId, p_changes: { paused_until: until }, p_now: context.now.toISOString(),
          });
          return !error;
        }
        if (action === "delete-user") {
          const { error } = await db.auth.admin.deleteUser(userId);
          return !error;
        }
        return await notifyDevices(db, userId, {
          kind: "test", idempotencyKey: "admin-test:" + randomUUID(), body: messages.admin.user.testNotification,
        }) === "sent";
      });
      if (!succeeded) return { status: "failed" };
    }
  } catch {
    return { status: "failed" };
  }
  if (action === "delete-user") redirect(adminUsersUrl(filters, { deleted: "1" }));
  refresh();
  return { status: "saved" };
}
