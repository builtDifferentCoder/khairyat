import { createClient } from "@supabase/supabase-js";

export type WaitlistRow = {
  name: string;
  email: string;
  whatsapp_number: string;
  payer_country: string;
  parent_city: string;
};

export type InsertResult = "ok" | "duplicate" | "error";

export type WaitlistStore = { insert(row: WaitlistRow): Promise<InsertResult> };

/** In-memory store for end-to-end tests only (WAITLIST_FAKE_STORE=1). Never used in production. */
const memory = new Set<string>();
const memoryStore: WaitlistStore = {
  async insert(row) {
    if (memory.has(row.email)) return "duplicate";
    memory.add(row.email);
    return "ok";
  },
};

function supabaseStore(url: string, serviceKey: string): WaitlistStore {
  const client = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    async insert(row) {
      const { error } = await client.from("waitlist").insert(row);
      if (!error) return "ok";
      if (error.code === "23505") return "duplicate";
      console.error("[waitlist] Supabase insert failed:", error.code, error.message);
      return "error";
    },
  };
}

/** Returns the configured store, or null (with a server warning) if Supabase isn't set up. */
export function getWaitlistStore(): WaitlistStore | null {
  if (process.env.WAITLIST_FAKE_STORE === "1" && process.env.VERCEL_ENV !== "production") return memoryStore;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Vercel's Supabase integration adds SUPABASE_SERVICE_ROLE_KEY; SUPABASE_SERVICE_KEY is accepted as an alias.
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) {
    console.warn(
      "[waitlist] NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SERVICE_KEY) is not set; waitlist sign-ups are disabled.",
    );
    return null;
  }
  return supabaseStore(url, key);
}
