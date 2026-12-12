"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminFixture, getUserDetail } from "@/lib/admin/data";
import { adminEmails, getAdminContext, resolveAdminRole, type AdminContext } from "@/lib/auth/admin";
import { loginSchema } from "@/lib/auth/credentials";
import { localDay } from "@/lib/checkin/schedule";
import { pushChannel } from "@/lib/notifications/push";
import messages from "../../../messages/en.json";

const userAction = z.enum(["test-push", "pause", "resume", "delete-user"]);
const roleAction = z.enum(["add-admin", "remove-admin"]);
type AuditAction = z.infer<typeof userAction> | z.infer<typeof roleAction>;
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

export async function manageUser(_state: AdminResult, form: FormData): Promise<AdminResult> {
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
    if (action === "delete-user" && (!target.user.email || form.get("confirm") !== target.user.email || context.user.id === userId)) {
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
      if (action === "delete-user" && target.user.email && await resolveAdminRole(db, target.user.email)) return { status: "invalid" };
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
        const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
        if (!publicKey || !privateKey || !subject) return false;
        const { data: devices, error } = await db.from("push_subscriptions").select("endpoint,p256dh,auth").eq("user_id", userId).limit(8);
        if (error || !devices?.length) return false;
        const channel = pushChannel({ publicKey, privateKey, subject });
        const key = `admin-test:${randomUUID()}`;
        const sent = await Promise.allSettled(devices.map(({ endpoint, p256dh, auth }) => channel.send(
          { subscription: { endpoint, keys: { p256dh, auth } } },
          { idempotencyKey: key, title: messages.meta.title, body: messages.admin.user.testNotification },
        )));
        return sent.some(({ status }) => status === "fulfilled");
      });
      if (!succeeded) return { status: "failed" };
    }
  } catch {
    return { status: "failed" };
  }
  if (action === "delete-user") redirect("/admin/users");
  refresh();
  return { status: "saved" };
}

export async function manageAdmin(_state: AdminResult, form: FormData): Promise<AdminResult> {
  const operation = roleAction.safeParse(form.get("operation"));
  const parsed = loginSchema.safeParse({ email: form.get("email") });
  if (!operation.success || !parsed.success) return { status: "invalid" };
  const action = operation.data;
  const email = parsed.data.email;
  try {
    const context = await getAdminContext();
    if (context?.role !== "owner") return { status: "failed" };
    if (email === context.user.email || adminEmails().has(email)) return { status: "invalid" };
    if (context.test) {
      const fixture = adminFixture(context);
      const found = fixture.admins.find((admin) => admin.email === email);
      if (action === "add-admin") {
        if (found) return { status: "invalid" };
        fixture.admins.push({ email, role: "admin", from_environment: false });
      } else {
        if (!found || found.from_environment || found.role !== "admin") return { status: "invalid" };
        fixture.admins = fixture.admins.filter((admin) => admin.email !== email);
      }
    } else {
      const db = context.db;
      const succeeded = await withAudit(context, action, email, async () => {
        if (action === "add-admin") {
          const { error } = await db.from("admins").insert({ email, role: "admin" });
          return !error;
        }
        const { data, error } = await db.from("admins").delete().eq("email", email)
          .eq("role", "admin").eq("from_environment", false).select("id").maybeSingle();
        return !error && Boolean(data);
      });
      if (!succeeded) return { status: "failed" };
    }
  } catch {
    return { status: "failed" };
  }
  refresh();
  return { status: "saved" };
}
