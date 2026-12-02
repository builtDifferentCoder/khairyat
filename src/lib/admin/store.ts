import type { SupabaseClient } from "@supabase/supabase-js";
import type { CheckinStatus } from "@/lib/dashboard/types";

export const adminPageSize = 40;
export type Overview = { accounts: number; activeParents: number; statuses: Partial<Record<CheckinStatus, number>>; openAlerts: number; failedSends: number; monthlyCost: number };
export type AdminAccount = { id: string; email: string; name: string | null; plan: string | null; market: string; subscription_status: string; created_at: string };
export type AccountDetail = AdminAccount & { parents: { id: string; name: string; whatsapp_number: string; timezone: string; checkin_time: string; active: boolean }[] };
export type WaitlistEntry = { id: string; name: string; email: string; whatsapp_number: string; payer_country: string; parent_city: string; created_at: string };
export type AdminCheckin = { id: string; status: CheckinStatus; scheduled_at: string; sent_at: string | null; manual_no_reply_at: string | null; parent: { name: string; whatsapp_number: string; timezone: string } };

export interface AdminStore {
  overview(now: Date): Promise<Overview>;
  accounts(page: number): Promise<AdminAccount[]>;
  account(id: string): Promise<AccountDetail | null>;
  waitlist(page: number): Promise<WaitlistEntry[]>;
  today(now: Date): Promise<AdminCheckin[]>;
  exportWaitlist(): AsyncIterable<WaitlistEntry>;
}

const accountColumns = "id,email,name,plan,market,subscription_status,created_at";
const waitlistColumns = "id,name,email,whatsapp_number,payer_country,parent_city,created_at";

function read<T>({ data, error }: { data: T; error: unknown }): T {
  if (error) throw new Error("Admin database request failed");
  return data;
}

export function createAdminStore(db: SupabaseClient): AdminStore {
  return {
    async overview(now) { return read(await db.rpc("admin_overview", { p_now: now.toISOString() })); },
    async accounts(page) {
      const start = (page - 1) * adminPageSize;
      return read(await db.from("accounts").select(accountColumns).order("created_at", { ascending: false }).order("id").range(start, start + adminPageSize)) ?? [];
    },
    async account(id) {
      return read(await db.from("accounts").select(`${accountColumns},parents(id,name,whatsapp_number,timezone,checkin_time,active)`).eq("id", id).maybeSingle());
    },
    async waitlist(page) {
      const start = (page - 1) * adminPageSize;
      return read(await db.from("waitlist").select(waitlistColumns).order("created_at", { ascending: false }).order("id").range(start, start + adminPageSize)) ?? [];
    },
    async today(now) {
      const since = new Date(now.getTime() - 86_400_000).toISOString();
      return (read(await db.from("checkins").select("id,status,scheduled_at,sent_at,manual_no_reply_at,parent:parents!inner(name,whatsapp_number,timezone)")
        .eq("parent.active", true).gt("scheduled_at", since).lte("scheduled_at", now.toISOString()).order("scheduled_at", { ascending: false })) ?? []) as unknown as AdminCheckin[];
    },
    async *exportWaitlist() {
      let after: string | undefined;
      for (;;) {
        const query = db.from("waitlist").select(waitlistColumns).order("id").limit(250);
        const rows = read(await (after ? query.gt("id", after) : query)) ?? [];
        if (!rows.length) return;
        yield* rows;
        after = rows.at(-1)!.id;
      }
    },
  };
}
