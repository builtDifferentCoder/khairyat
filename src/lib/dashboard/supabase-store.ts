import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { normaliseTime } from "./schemas";
import {
  PlanLimitError,
  type Account,
  type AlertRow,
  type Checkin,
  type Contact,
  type DashboardStore,
  type Parent,
  type ParentWithContacts,
} from "./types";

type Row = Record<string, unknown>;

const ACCOUNT_COLUMNS = "id,user_id,email,market,currency,plan,subscription_status,trial_ends_at";
const PARENT_COLUMNS =
  "id,account_id,name,whatsapp_number,language,timezone,checkin_time,reminder_after_min,alert_after_min,backup_after_min,active";
const CONTACT_COLUMNS = "id,parent_id,name,whatsapp_number,email,escalation_order";

function fail(where: string, error: PostgrestError): never {
  if (error.message.includes("plan_limit_parents")) throw new PlanLimitError("parents");
  if (error.message.includes("plan_limit_contacts")) throw new PlanLimitError("contacts");
  throw new Error(`[dashboard] ${where} failed: ${error.code} ${error.message}`);
}

const toParent = (r: Row): Parent => ({ ...(r as Parent), checkin_time: normaliseTime(String(r.checkin_time)) });

/**
 * The real store. `client` acts as the signed-in user, so row-level security limits every
 * query to their own rows. `admin` (service role) is used only for the billing fields on
 * accounts and for deleting the login itself.
 */
export function createSupabaseStore(
  client: SupabaseClient,
  admin: SupabaseClient | null,
  user: { id: string; email: string },
): DashboardStore {
  function requireAdmin(): SupabaseClient {
    if (!admin) throw new Error("[dashboard] SUPABASE_SERVICE_ROLE_KEY is not set; account changes are disabled.");
    return admin;
  }

  return {
    async getAccount() {
      const { data, error } = await client.from("accounts").select(ACCOUNT_COLUMNS).eq("user_id", user.id).maybeSingle();
      if (error) fail("getAccount", error);
      return (data as Account | null) ?? null;
    },
    async createAccount(row) {
      const { data, error } = await requireAdmin().from("accounts").insert(row).select(ACCOUNT_COLUMNS).single();
      if (error?.code === "23505") {
        // Created by a parallel request a moment ago.
        const existing = await this.getAccount();
        if (existing) return existing;
      }
      if (error) fail("createAccount", error);
      return data as Account;
    },
    async setPlan(plan) {
      const { error } = await requireAdmin().from("accounts").update({ plan }).eq("user_id", user.id);
      if (error) fail("setPlan", error);
    },
    async listParents() {
      const { data, error } = await client
        .from("parents")
        .select(`${PARENT_COLUMNS},contacts(${CONTACT_COLUMNS})`)
        .order("created_at")
        .order("escalation_order", { referencedTable: "contacts" });
      if (error) fail("listParents", error);
      return ((data ?? []) as Row[]).map(
        (r): ParentWithContacts => ({ ...toParent(r), contacts: (r.contacts as Contact[] | null) ?? [] }),
      );
    },
    async addParent(accountId, input) {
      const { data, error } = await client
        .from("parents")
        .insert({ ...input, account_id: accountId })
        .select(PARENT_COLUMNS)
        .single();
      if (error) fail("addParent", error);
      return toParent(data as Row);
    },
    async updateParent(parentId, input) {
      const { data, error } = await client.from("parents").update(input).eq("id", parentId).select("id");
      if (error) fail("updateParent", error);
      return (data ?? []).length > 0;
    },
    async addContact(parentId, input, order) {
      const { error } = await client.from("contacts").insert({ ...input, parent_id: parentId, escalation_order: order });
      if (error) fail("addContact", error);
    },
    async updateContact(contactId, input) {
      const { data, error } = await client.from("contacts").update(input).eq("id", contactId).select("id");
      if (error) fail("updateContact", error);
      return (data ?? []).length > 0;
    },
    async deleteContact(contactId) {
      const { data, error } = await client.from("contacts").delete().eq("id", contactId).select("id");
      if (error) fail("deleteContact", error);
      return (data ?? []).length > 0;
    },
    async setContactOrder(parentId, orderedIds) {
      const results = await Promise.all(
        orderedIds.map((id, i) =>
          client.from("contacts").update({ escalation_order: i + 1 }).eq("id", id).eq("parent_id", parentId),
        ),
      );
      const error = results.find((r) => r.error)?.error;
      if (error) fail("setContactOrder", error);
    },
    async checkinsSince(parentIds, sinceIso) {
      if (parentIds.length === 0) return [];
      const { data, error } = await client
        .from("checkins")
        .select("id,parent_id,scheduled_at,sent_at,status,replied_at")
        .in("parent_id", [...parentIds])
        .gte("scheduled_at", sinceIso)
        .order("scheduled_at");
      if (error) fail("checkinsSince", error);
      return (data ?? []) as Checkin[];
    },
    async recentAlerts(parentIds, limit) {
      if (parentIds.length === 0) return [];
      const { data, error } = await client
        .from("alerts")
        .select("id,channel,sent_at,acknowledged_at,contact:contacts(name),checkin:checkins!inner(parent_id)")
        .in("checkin.parent_id", [...parentIds])
        .not("sent_at", "is", null)
        .order("sent_at", { ascending: false, nullsFirst: false })
        .limit(limit);
      if (error) fail("recentAlerts", error);
      return ((data ?? []) as Row[]).map(
        (r): AlertRow => ({
          id: String(r.id),
          parent_id: String((r.checkin as Row).parent_id),
          contact_name: ((r.contact as Row | null)?.name as string | undefined) ?? null,
          channel: r.channel as AlertRow["channel"],
          sent_at: (r.sent_at as string | null) ?? null,
          acknowledged_at: (r.acknowledged_at as string | null) ?? null,
        }),
      );
    },
    async deleteAccount() {
      // Check first, so we never delete the data but leave the login behind.
      const service = requireAdmin();
      // Deleting the account row cascades to parents, contacts, check-ins and alerts.
      const { error } = await client.from("accounts").delete().eq("user_id", user.id);
      if (error) fail("deleteAccount", error);
      // Waitlist sign-ups with the same email are personal data too.
      const waitlist = await service.from("waitlist").delete().eq("email", user.email);
      if (waitlist.error) console.error("[dashboard] waitlist cleanup failed:", waitlist.error.code);
      // Finally the login itself (auth.users); accounts.user_id cascades from it too.
      const { error: authError } = await service.auth.admin.deleteUser(user.id);
      if (authError) throw new Error(`[dashboard] deleteUser failed: ${authError.message}`);
    },
  };
}
