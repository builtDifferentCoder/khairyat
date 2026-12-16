"use server";

import { createHmac } from "node:crypto";
import { compare } from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminConfig, adminCookie, issueAdminSession, lifetime } from "@/lib/auth/admin-session";
import { testAuthEnabled } from "@/lib/auth/test-mode";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function loginAdmin(form: FormData) {
  const h = await headers();
  const host = h.get("host");
  const config = adminConfig(host);
  const test = testAuthEnabled(process.env, host);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  let success = false;
  if (config) {
    try {
      const db = test ? null : createSupabaseAdminClient();
      const address = h.get("x-vercel-forwarded-for")?.split(",")[0].trim() || "local";
      const p_source = createHmac("sha256", config.signingKey).update("source:" + address).digest("hex");
      const slot = await db?.rpc("admin_login_slot", { p_source });
      if (test || slot?.data === true) {
        success = Buffer.byteLength(password) <= 72 && await compare(password, config.hash) && config.email === email;
        if (success) await db?.rpc("admin_login_slot", { p_source, p_clear: true });
      }
    } catch { success = false; }
    if (success) {
      (await cookies()).set(adminCookie, issueAdminSession(config), {
        httpOnly: true, secure: !test && (process.env.NODE_ENV === "production" || h.get("x-forwarded-proto") === "https"),
        sameSite: "strict", maxAge: lifetime, path: "/",
      });
    }
  }
  redirect(success ? "/admin" : "/admin?error=login");
}

export async function logoutAdmin() {
  (await cookies()).delete(adminCookie);
  redirect("/admin");
}
