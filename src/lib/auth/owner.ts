import { cache } from "react";
import { cookies } from "next/headers";
import { getAppContext } from "@/lib/checkin/store";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const ownerAccount = cache(async () => {
  const app = await getAppContext();
  if (!app) return null;
  const { id } = app.session.user;
  if (app.test) {
    const saved = (await cookies()).get("khairyat-e2e-owner")?.value;
    if (!saved && id.startsWith("test-google-")) return null;
    const [username, kind] = saved?.split(":") ?? ["sunnyhamza", "password"];
    return { username, password: kind !== "google", name: (await app.store.profile())?.display_name ?? "Hamza" };
  }
  const db = createSupabaseAdminClient()!;
  const { data, error } = await db.from("profiles").select("username,display_name,account_keys(user_id)")
    .eq("user_id", id).is("deleted_at", null).maybeSingle();
  if (error) throw new Error("Account unavailable");
  return data && { username: String(data.username), name: String(data.display_name),
    password: Array.isArray(data.account_keys) ? data.account_keys.length > 0 : Boolean(data.account_keys) };
});
