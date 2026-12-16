import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { connection } from "next/server";
import { cookies, headers } from "next/headers";
import { testAuthEnabled, testNow, waitForTestRender } from "./test-mode";
import { adminConfig, adminCookie, validAdminSession } from "./admin-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export type AdminContext = {
  user: { id: null; email: string };
  now: Date;
} & ({ test: true; db: null; testKey: string } | { test: false; db: SupabaseClient });

export const getAdminContext = cache(async (): Promise<AdminContext | null> => {
  await connection();
  const host = (await headers()).get("host");
  const config = adminConfig(host);
  const store = await cookies();
  if (!config || !validAdminSession(config, store.get(adminCookie)?.value)) return null;
  const user = { id: null, email: config.email };
  if (testAuthEnabled(process.env, host)) {
    await waitForTestRender(store.get("khairyat-e2e-render-delay")?.value);
    const seed = store.get("khairyat-e2e-admin")?.value ?? "default";
    return { user, test: true, db: null, testKey: seed, now: testNow(process.env, host) ?? new Date() };
  }
  const db = createSupabaseAdminClient();
  return db ? { user, db, test: false, now: new Date() } : null;
});
