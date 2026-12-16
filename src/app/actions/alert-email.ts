"use server";

import { createHmac, randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import { visibleEmail } from "@/lib/auth/account";
import { getAppContext } from "@/lib/checkin/store";
import { getConnectionInvite } from "@/lib/notifications/public-links";
import { deliveryText } from "@/lib/notifications/delivery-copy";
import { resendChannel } from "@/lib/notifications/email";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export type EmailState = "idle" | "code" | "saved" | "error" | "wrong";

export async function alertEmail(person: string, _state: EmailState, form: FormData): Promise<EmailState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const code = form.get("resend") ? "" : String(form.get("code") ?? "").trim();
  if (!z.uuid().safeParse(person).success || !z.email().max(254).safeParse(email).success || !visibleEmail(email)) return "error";
  try {
    const app = await getAppContext();
    const connection = await getConnectionInvite();
    const connected = connection?.person.id === person;
    if (app?.test || (connected && connection?.test)) return code ? "saved" : "code";
    const db = createSupabaseAdminClient();
    const secret = process.env.ALERT_SIGNING_SECRET;
    const key = process.env.RESEND_API_KEY;
    if (!db || !secret || !key || (!connected && !app)) return "error";
    const { data } = await db.from("people").select("contact_user_id,email").eq("id", person)
      .eq("status", "accepted").maybeSingle();
    if (!data || (!connected && data.contact_user_id !== app?.session.user.id)) return "error";
    const verified = (connected && data.email?.toLowerCase() === email) ||
      (app?.session.user.emailVerified && app.session.user.email?.toLowerCase() === email && data.contact_user_id === app.session.user.id);
    const hash = (value: string) => createHmac("sha256", secret).update(JSON.stringify(["alerts", person, email, value])).digest("hex");
    if (!verified) {
      const limit = await db.rpc("account_attempt", { p_bucket: "alerts:" + person });
      if (limit.error || limit.data > 8) return "error";
      if (!code) {
        const pin = String(randomInt(100000, 1000000));
        const saved = await db.from("person_alerts").update({
          code_hash: hash(pin), expires_at: new Date(Date.now() + 900000).toISOString(),
        }).eq("person_id", person).select("person_id").single();
        if (saved.error) return "error";
        await resendChannel(key).send(email, {
          title: deliveryText("invites.codeTitle"), body: deliveryText("invites.codeBody", { code: pin }),
          idempotencyKey: randomUUID(),
        });
        return "code";
      }
    }
    let change = db.from("person_alerts").update({
      email, code_hash: null, expires_at: null,
    }).eq("person_id", person);
    if (!verified) change = change.eq("code_hash", hash(code)).gt("expires_at", new Date().toISOString());
    const result = await change.select("person_id").maybeSingle();
    return result.data ? "saved" : "wrong";
  } catch { return "error"; }
}
