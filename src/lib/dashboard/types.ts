import type { PlanId } from "@/lib/pricing";

/** Rows as the app uses them (docs/SPEC.md, Data model; supabase/migrations/*_core.sql). */

export type Market = "pk" | "intl";
export type AccountCurrency = "PKR" | "USD";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "expired";
export type ParentLanguage = "en" | "ur";
export type CheckinStatus = "scheduled" | "sent" | "reminded" | "replied_ok" | "needs_help" | "missed";

export type Account = {
  id: string;
  user_id: string;
  email: string;
  market: Market;
  currency: AccountCurrency;
  plan: PlanId | null;
  subscription_status: SubscriptionStatus;
  trial_ends_at: string;
};

export type NewAccount = Omit<Account, "id">;

export type Contact = {
  id: string;
  parent_id: string;
  name: string;
  whatsapp_number: string;
  email: string | null;
  escalation_order: number;
};

export type Parent = {
  id: string;
  account_id: string;
  name: string;
  whatsapp_number: string;
  language: ParentLanguage;
  timezone: string;
  /** "HH:MM" */
  checkin_time: string;
  reminder_after_min: number;
  alert_after_min: number;
  backup_after_min: number;
  active: boolean;
};

export type ParentWithContacts = Parent & { contacts: Contact[] };

export type Checkin = {
  id: string;
  parent_id: string;
  scheduled_at: string;
  sent_at: string | null;
  status: CheckinStatus;
  replied_at: string | null;
};

export type AlertRow = {
  id: string;
  parent_id: string;
  contact_name: string | null;
  channel: "whatsapp" | "email";
  sent_at: string | null;
  acknowledged_at: string | null;
};

export type ParentInput = {
  name: string;
  whatsapp_number: string;
  language: ParentLanguage;
  timezone: string;
  checkin_time: string;
};

export type TimingsInput = {
  reminder_after_min: number;
  alert_after_min: number;
  backup_after_min: number;
};

export type ContactInput = { name: string; whatsapp_number: string; email: string | null };

/** Everything the dashboard reads and writes, always scoped to the signed-in user. */
export interface DashboardStore {
  getAccount(): Promise<Account | null>;
  /** Server-trusted insert (billing fields are never written by the browser). */
  createAccount(row: NewAccount): Promise<Account>;
  setPlan(plan: PlanId): Promise<void>;
  listParents(): Promise<ParentWithContacts[]>;
  addParent(accountId: string, input: ParentInput): Promise<Parent>;
  updateParent(parentId: string, input: ParentInput & TimingsInput): Promise<boolean>;
  addContact(parentId: string, input: ContactInput, order: number): Promise<void>;
  updateContact(contactId: string, input: ContactInput): Promise<boolean>;
  deleteContact(contactId: string): Promise<boolean>;
  setContactOrder(parentId: string, orderedIds: ReadonlyArray<string>): Promise<void>;
  checkinsSince(parentIds: ReadonlyArray<string>, sinceIso: string): Promise<Checkin[]>;
  recentAlerts(parentIds: ReadonlyArray<string>, limit: number): Promise<AlertRow[]>;
  /** Deletes the account and every row that belongs to it, and the login itself. */
  deleteAccount(): Promise<void>;
}

/** Thrown by stores when the database refuses an insert because of the plan limit. */
export class PlanLimitError extends Error {
  constructor(public readonly kind: "parents" | "contacts") {
    super(`plan_limit_${kind}`);
  }
}
