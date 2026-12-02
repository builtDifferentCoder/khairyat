import { cookies } from "next/headers";
import { siteUrl } from "@/lib/site-url";
import { supabasePublicEnv } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { MetaCloudClient, resendEmail } from "./client";
import { manualEnabled, metaConfig, simulatorAllowed, warnIfMetaDisabled } from "./config";
import type { Engine } from "./engine";
import { getSimulation, simulatorCookie } from "./simulator";
import { createEngineStore } from "./supabase-store";
import { createManualQueue } from "./manual-store";

export async function currentSimulation() {
  if (!simulatorAllowed()) return null;
  return getSimulation((await cookies()).get(simulatorCookie)?.value);
}

export async function engineContext(): Promise<{ engine: Engine; now: Date } | null> {
  const simulation = await currentSimulation();
  if (simulation) return { engine: simulation.engine, now: simulation.now };

  warnIfMetaDisabled();
  const url = supabasePublicEnv()?.url;
  if (!url || !URL.canParse(url) || !["http:", "https:"].includes(new URL(url).protocol)) return null;
  const db = createSupabaseAdminClient();
  if (!db) return null;
  return createProductionEngine(db);
}

export function createProductionEngine(db: NonNullable<ReturnType<typeof createSupabaseAdminClient>>) {
  const config = metaConfig();
  const manual = manualEnabled();
  return {
    now: new Date(),
    engine: {
      store: createEngineStore(db, manual), whatsapp: config ? new MetaCloudClient(config) : null,
      manual: manual ? createManualQueue(db) : undefined,
      sendEmail: resendEmail(process.env.RESEND_API_KEY), ackSecret: process.env.ACK_SIGNING_SECRET ?? "", origin: siteUrl().origin,
    },
  };
}
