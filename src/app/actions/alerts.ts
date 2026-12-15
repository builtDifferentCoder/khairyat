"use server";

import { cookies, headers } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { CONNECT_COOKIE, hashLink, signLink } from "@/lib/notifications/links";
import { getAlert, getConnectionInvite, getInvitation, getUnsubscribeLink } from "@/lib/notifications/public-links";

export type LinkResult = { status: "idle" | "error" | "declined" };

export async function answerInvite(token: string, _state: LinkResult, data: FormData): Promise<LinkResult> {
  const operation = data.get("operation");
  if (operation !== "accepted" && operation !== "declined") return { status: "error" };
  try {
    const [invite, session] = await Promise.all([getInvitation(token), getSession()]);
    if (!invite) return { status: "error" };
    const now = Date.now();
    const connection = operation === "accepted" && (invite.test ? "review" : signLink({
      purpose: "connect", person: invite.person.id, expires: now + 30 * 60_000,
    }, process.env.ALERT_SIGNING_SECRET ?? ""));
    if (invite.test) invite.test.invitation = operation;
    else if (invite.db) {
      const canLink = operation === "accepted" && session?.user.emailVerified &&
        session.user.email === invite.person.email?.toLowerCase() && session.user.id !== invite.person.owner_id;
      const { data: updated, error } = await invite.db.from("people").update({
        status: operation, invite_token_hash: null,
        accepted_at: operation === "accepted" ? new Date(now).toISOString() : null,
        contact_user_id: canLink ? session.user.id : null,
      }).eq("id", invite.person.id).eq("status", "invited").eq("invite_token_hash", hashLink(token))
        .select("id").maybeSingle();
      if (error || !updated) return { status: "error" };
    } else return { status: "error" };
    if (connection) {
      const host = (await headers()).get("host") ?? "";
      (await cookies()).set(CONNECT_COOKIE, connection, {
        path: "/", httpOnly: true, sameSite: "lax", secure: !host.startsWith("localhost:") && !host.startsWith("127.0.0.1:"),
        maxAge: 30 * 60,
      });
    }
  } catch {
    return { status: "error" };
  }
  if (operation === "declined") return { status: "declined" };
  redirect("/connect");
}

export async function resolveAlert(token: string): Promise<LinkResult> {
  try {
    const link = await getAlert(token);
    if (!link) return { status: "error" };
    if (!link.row.resolved_at && !link.row.checked_in_at) {
      if (link.test) link.test.resolved = true;
      else if (link.db) {
        const { error } = await link.db.rpc("khairyat_resolve_alert", {
          p_id: link.row.id, p_person: link.person.id, p_now: new Date().toISOString(),
        });
        if (error) return { status: "error" };
      } else return { status: "error" };
    }
  } catch {
    return { status: "error" };
  }
  refresh();
  return { status: "idle" };
}

export async function stopAlerts(token: string): Promise<LinkResult> {
  try {
    const link = await getUnsubscribeLink(token);
    if (!link) return { status: "error" };
    if (link.test) link.test.invitation = "removed";
    else if (link.db) {
      const { error } = await link.db.from("people").update({ status: "removed", invite_token_hash: null, contact_user_id: null })
        .eq("id", link.person.id).neq("status", "removed");
      if (error) return { status: "error" };
    } else return { status: "error" };
  } catch {
    return { status: "error" };
  }
  refresh();
  return { status: "idle" };
}

export async function linkConfirmedPerson(): Promise<LinkResult> {
  try {
    const [session, link] = await Promise.all([getSession(), getConnectionInvite()]);
    if (!session?.user.emailVerified || !link || session.user.email !== link.person.email?.toLowerCase() ||
      session.user.id === link.person.owner_id) return { status: "error" };
    if (link.test) link.test.linked = true;
    else if (link.db) {
      const { data, error } = await link.db.from("people").update({ contact_user_id: session.user.id })
        .eq("id", link.person.id).eq("status", "accepted").select("id").maybeSingle();
      if (error || !data) return { status: "error" };
    } else return { status: "error" };
  } catch {
    return { status: "error" };
  }
  refresh();
  return { status: "idle" };
}

export async function finishConnecting() {
  (await cookies()).delete(CONNECT_COOKIE);
  redirect("/");
}
