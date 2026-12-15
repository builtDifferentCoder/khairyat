"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { visibleEmail } from "@/lib/auth/account";
import { testTokens } from "@/lib/checkin/inbox";
import { requireProfile } from "@/lib/checkin/session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function startInvite(token: string, form: FormData) {
  if (!z.uuid().safeParse(token).success) redirect("/");
  const host = (await headers()).get("host") ?? "";
  (await cookies()).set("khairyat-personal", token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 3600,
    secure: !host.startsWith("localhost:") && !host.startsWith("127.0.0.1:"),
  });
  redirect(form.get("create") ? "/signup" : "/login");
}

export async function dismissPersonal() {
  (await cookies()).delete("khairyat-personal");
  redirect("/today");
}

export async function rotateInvite() {
  const app = await requireProfile();
  const user = app.session.user.id;
  const token = randomUUID();
  if (app.test) testTokens.set(user, token);
  else {
    const result = await createSupabaseAdminClient()?.from("invite_links").upsert({ user_id: user, token });
    if (!result || result.error) return "error";
  }
  refresh();
  return "rotated";
}

const outcome = z.enum(["accepted", "confirm", "channel", "invalid"]);
export type Acceptance = z.infer<typeof outcome> | "idle" | "failed";
export async function acceptPersonal(token: string, _previous: Acceptance, form: FormData): Promise<Acceptance> {
  const app = await requireProfile();
  const raw = String(form.get("email") ?? "").trim();
  if (!z.uuid().safeParse(token).success) return "invalid";
  if (raw && (!z.email().max(254).safeParse(raw).success || !visibleEmail(raw))) return "channel";
  if (!raw && !await app.store.hasPush()) return "channel";
  let status: Acceptance;
  if (app.test) status = raw ? "confirm" : "accepted";
  else {
    if (raw && (!process.env.RESEND_API_KEY || !process.env.ALERT_SIGNING_SECRET)) return "failed";
    const result = await createSupabaseAdminClient()?.rpc("khairyat_accept_personal", {
      p_viewer: app.session.user.id, p_token: token, p_email: raw || null,
    });
    const parsed = outcome.safeParse(result?.data);
    status = parsed.success ? parsed.data : "invalid";
  }
  if (status === "accepted" || status === "confirm") (await cookies()).delete("khairyat-personal");
  return status;
}
