"use server";

import { randomInt, randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DAY_MS, hashLink, INVITE_DAYS } from "@/lib/notifications/links";
import { legacyUntil, shareCode, validShare } from "@/lib/checkin/share-code";
import { inviteAllowed } from "@/lib/auth/account-limits";
import { testLinks, testTokens } from "@/lib/checkin/inbox";
import { requireProfile } from "@/lib/checkin/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function startInvite(token: string, form: FormData) {
  if (!shareCode.safeParse(token).success) redirect("/");
  const host = (await headers()).get("host") ?? "";
  (await cookies()).set("khairyat-personal", token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 3600,
    secure: !host.startsWith("localhost:") && !host.startsWith("127.0.0.1:"),
  });
  redirect(form.get("create") ? "/signup" : "/login");
}

export async function rememberPersonal(input?: string) {
  const jar = await cookies();
  const handoff = jar.get("khairyat-personal")?.value;
  const token = input ?? handoff;
  if (!token || !shareCode.safeParse(token).success) return false;
  const app = await requireProfile();
  const viewer = app.session.user.id;
  if (app.test) {
    const links = testLinks.get(viewer) ?? new Set<string>();
    testLinks.set(viewer, links.add(token));
  } else {
    const db = createSupabaseAdminClient();
    if (!db || !await inviteAllowed(db, await headers(), "open")) return false;
    const [code, day] = token.split("~");
    const link = await db.from("invite_links").select("user_id").eq("short_code", code).maybeSingle();
    if (!link.data || !validShare(token, link.data.user_id, Date.now())) return false;
    const expiry = day ? (Number(day) + INVITE_DAYS) * DAY_MS : legacyUntil;
    const saved = await db.rpc("khairyat_save_link", {
      p_viewer: viewer, p_code: code, p_day: day ? Number(day) : null,
      p_hash: hashLink(token), p_expiry: new Date(expiry).toISOString(),
    });
    if (saved.error) return false;
  }
  if (token === handoff) jar.delete("khairyat-personal");
  return true;
}

export async function dismissPersonal(token: string) {
  if (!await rememberPersonal(token)) return "unavailable";
  redirect("/today");
}

export async function declineLink(id: string) {
  const app = await requireProfile();
  const viewer = app.session.user.id;
  if (app.test) testLinks.get(viewer)?.delete(id);
  else {
    if (!z.uuid().safeParse(id).success) return;
    const result = await createSupabaseAdminClient()?.from("pending_links").delete().eq("viewer_id", viewer).eq("id", id);
    if (!result || result.error) throw new Error("Could not remove invite");
  }
  refresh();
}

export async function rotateInvite() {
  const app = await requireProfile();
  const user = app.session.user.id;
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const token = Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join("");
  if (app.test) testTokens.set(user, token);
  else {
    const db = createSupabaseAdminClient();
    if (!db || !await inviteAllowed(db,await headers(),"rotate",user)) return "error";
    const result = await db.from("invite_links").upsert({ user_id: user, token: randomUUID(), short_code: token });
    if (!result || result.error) return "error";
  }
  refresh();
  return "rotated";
}

export async function acceptPersonal(token: string) {
  const app = await requireProfile();
  if (!shareCode.safeParse(token).success) return "invalid";
  let personId: string;
  if (app.test) {
    testLinks.get(app.session.user.id)?.delete(token);
    personId = randomUUID();
  } else {
    const db = createSupabaseAdminClient();
    if (!db) return "unavailable";
    const viewer = app.session.user.id;
    if (!await inviteAllowed(db, await headers(), "accept", viewer)) return "unavailable";
    const code = token.split("~")[0];
    const link = await db.from("invite_links").select("user_id").eq("short_code", code).maybeSingle();
    if (link.error) return "unavailable";
    if (!link.data || link.data.user_id === viewer || !validShare(token, link.data.user_id, Date.now())) return "invalid";
    const person = await db.rpc("khairyat_accept_link", { p_viewer: viewer, p_code: code });
    const parsed = z.uuid().safeParse(person.data);
    if (person.error || !parsed.success) return "unavailable";
    personId = parsed.data;
  }
  // A cookie mutation makes Next render the route again. Only clear the
  // sign-in handoff for this invite, preserving other open invitations.
  const jar = await cookies();
  if (jar.get("khairyat-personal")?.value === token) jar.delete("khairyat-personal");
  return personId;
}
