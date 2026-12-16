import { cache } from "react";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getAppContext } from "./store";

export const alertChannels = cache(async () => {
  const app = await getAppContext();
  const channels = new Map<string, string>();
  if (!app) return channels;
  if (app.test) {
    for (const entry of await app.store.watchList()) {
      if ((entry.alertsOff || (app.session.user.id.includes("-off-watching-") && entry.name === "Sara")) && !await app.store.hasPush()) channels.set(entry.person_id, "off");
    }
    if (app.session.user.id.includes("-alerts-off-")) {
      for (const person of await app.store.people()) if (person.status === "accepted") channels.set(person.id, "off");
    }
  } else {
    const result = await createSupabaseAdminClient()?.rpc("khairyat_alert_channels", { p_user: app.session.user.id });
    for (const row of result?.data ?? []) channels.set(row.person_id, row.channel);
  }
  return channels;
});
