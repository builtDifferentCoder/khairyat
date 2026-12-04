import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getSession } from "@/lib/auth/session";
import { testAuthEnabled } from "@/lib/auth/test-mode";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { createProductionEngine } from "@/lib/whatsapp/runtime";
import { uuidPattern } from "@/lib/whatsapp/security";
import { hasAdminAccess } from "./access";
import { createAdminStore } from "./store";

export const getAdminContext = cache(async () => {
  const session = await getSession();
  if (!hasAdminAccess(session?.user.email, Boolean(session?.user.emailVerified))) return null;
  if (testAuthEnabled(process.env, (await headers()).get("host"))) {
    if (process.env.E2E_ADMIN_OPS !== "1") return null;
    const id = (await cookies()).get("khairyat-admin-test-state")?.value;
    if (!id || !uuidPattern.test(id)) return null;
    const { pilotFixture } = await import("./test-fixture");
    return pilotFixture(id);
  }
  const db = createSupabaseAdminClient();
  if (!db) return null;
  return { ...createProductionEngine(db), admin: createAdminStore(db), test: false as const };
});

export async function requireAdmin() {
  const context = await getAdminContext();
  if (!context) notFound();
  return context;
}
