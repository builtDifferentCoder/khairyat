import { canAddContact, canAddParent, planLimits } from "./limits";
import type { FormState } from "./form-state";
import {
  contactSchema,
  fieldErrors,
  formValues,
  normaliseTime,
  normaliseWhatsapp,
  parentSchema,
  planSchema,
  timingErrors,
  timingsSchema,
} from "./schemas";
import { PlanLimitError, type ContactInput, type DashboardStore, type ParentInput } from "./types";

/**
 * What each dashboard form does, given the signed-in user's store. Server Actions
 * (src/app/actions/dashboard.ts) wrap these with the session, refresh and redirects;
 * keeping them here lets the unit tests run them against a fake store.
 */

const PARENT_FIELDS = ["name", "whatsapp", "language", "timezone", "checkin_time"] as const;
const TIMING_FIELDS = ["reminder_after_min", "alert_after_min", "backup_after_min"] as const;
const CONTACT_FIELDS = ["name", "whatsapp", "email"] as const;

export type ParentField = (typeof PARENT_FIELDS)[number] | (typeof TIMING_FIELDS)[number];
export type ContactField = (typeof CONTACT_FIELDS)[number];

function failed<K extends string>(error: unknown, values: Partial<Record<K, string>>, plan: Parameters<typeof planLimits>[0]): FormState<K> {
  if (error instanceof PlanLimitError) {
    const limits = planLimits(plan);
    return error.kind === "parents"
      ? { status: "error", problem: "limitParents", max: limits.parents, values }
      : { status: "error", problem: "limitContacts", max: limits.contacts, values };
  }
  console.error("[dashboard]", error);
  return { status: "error", problem: "save", values };
}

const saved = (): FormState<never> => ({ status: "saved", at: Date.now() });

export async function choosePlanOp(store: DashboardStore, formData: FormData): Promise<FormState<"plan">> {
  const values = formValues(formData, ["plan"] as const);
  const parsed = planSchema.safeParse(values);
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error), values };
  try {
    await store.setPlan(parsed.data.plan);
    return saved();
  } catch (error) {
    return failed(error, values, null);
  }
}

function parseParent(formData: FormData) {
  const values = formValues(formData, PARENT_FIELDS);
  const parsed = parentSchema.safeParse(values);
  if (!parsed.success) return { ok: false as const, values, errors: fieldErrors<ParentField>(parsed.error) };
  const whatsapp = normaliseWhatsapp(parsed.data.whatsapp);
  if (!whatsapp) return { ok: false as const, values, errors: { whatsapp: "whatsapp" as const } };
  const input: ParentInput = {
    name: parsed.data.name,
    whatsapp_number: whatsapp,
    language: parsed.data.language,
    timezone: parsed.data.timezone,
    checkin_time: normaliseTime(parsed.data.checkin_time),
  };
  return { ok: true as const, values, input };
}

export async function addParentOp(store: DashboardStore, formData: FormData): Promise<FormState<ParentField>> {
  const p = parseParent(formData);
  if (!p.ok) return { status: "invalid", errors: p.errors, values: p.values };
  const account = await store.getAccount();
  if (!account) return { status: "error", problem: "save", values: p.values };
  try {
    const parents = await store.listParents();
    // Checked here for a friendly message; the database enforces it too.
    if (!canAddParent(account.plan, parents.length)) throw new PlanLimitError("parents");
    await store.addParent(account.id, p.input);
    return saved();
  } catch (error) {
    return failed(error, p.values, account.plan);
  }
}

export async function updateParentOp(store: DashboardStore, formData: FormData): Promise<FormState<ParentField>> {
  const p = parseParent(formData);
  const timingValues = formValues(formData, TIMING_FIELDS);
  const values = { ...p.values, ...timingValues };
  const timings = timingsSchema.safeParse(timingValues);
  const errors = {
    ...(p.ok ? {} : p.errors),
    ...(timings.success ? timingErrors(timings.data) : fieldErrors<ParentField>(timings.error)),
  };
  if (!p.ok || !timings.success || Object.keys(errors).length > 0) return { status: "invalid", errors, values };

  const parentId = String(formData.get("parentId") ?? "");
  try {
    const updated = await store.updateParent(parentId, { ...p.input, ...timings.data });
    return updated ? saved() : { status: "error", problem: "notFound", values };
  } catch (error) {
    return failed(error, values, null);
  }
}

function parseContact(formData: FormData) {
  const values = formValues(formData, CONTACT_FIELDS);
  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) return { ok: false as const, values, errors: fieldErrors<ContactField>(parsed.error) };
  const whatsapp = normaliseWhatsapp(parsed.data.whatsapp);
  if (!whatsapp) return { ok: false as const, values, errors: { whatsapp: "whatsapp" as const } };
  const input: ContactInput = { name: parsed.data.name, whatsapp_number: whatsapp, email: parsed.data.email || null };
  return { ok: true as const, values, input };
}

export async function addContactOp(store: DashboardStore, formData: FormData): Promise<FormState<ContactField>> {
  const c = parseContact(formData);
  if (!c.ok) return { status: "invalid", errors: c.errors, values: c.values };
  const parentId = String(formData.get("parentId") ?? "");
  const [account, parents] = await Promise.all([store.getAccount(), store.listParents()]);
  const parent = parents.find((p) => p.id === parentId);
  if (!account || !parent) return { status: "error", problem: "notFound", values: c.values };
  try {
    if (!canAddContact(account.plan, parent.contacts.length)) throw new PlanLimitError("contacts");
    await store.addContact(parentId, c.input, parent.contacts.length + 1);
    return saved();
  } catch (error) {
    return failed(error, c.values, account.plan);
  }
}

export async function updateContactOp(store: DashboardStore, formData: FormData): Promise<FormState<ContactField>> {
  const c = parseContact(formData);
  if (!c.ok) return { status: "invalid", errors: c.errors, values: c.values };
  try {
    const updated = await store.updateContact(String(formData.get("contactId") ?? ""), c.input);
    return updated ? saved() : { status: "error", problem: "notFound", values: c.values };
  } catch (error) {
    return failed(error, c.values, null);
  }
}

/** Removes a contact and renumbers the rest 1..n (the last one stays the backup). */
export async function removeContactOp(store: DashboardStore, contactId: string): Promise<void> {
  const parents = await store.listParents();
  const parent = parents.find((p) => p.contacts.some((c) => c.id === contactId));
  if (!parent) return;
  await store.deleteContact(contactId);
  await store.setContactOrder(
    parent.id,
    parent.contacts.filter((c) => c.id !== contactId).map((c) => c.id),
  );
}

/** Moves a contact one place up or down in the alert order. */
export async function moveContactOp(store: DashboardStore, contactId: string, direction: "up" | "down"): Promise<void> {
  const parents = await store.listParents();
  const parent = parents.find((p) => p.contacts.some((c) => c.id === contactId));
  if (!parent) return;
  const ids = parent.contacts.map((c) => c.id);
  const from = ids.indexOf(contactId);
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= ids.length) return;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  await store.setContactOrder(parent.id, ids);
}

/** The typed confirmation must match the account's email (case and spaces ignored). */
export function deleteConfirmed(typed: unknown, email: string): boolean {
  return typeof typed === "string" && typed.trim().toLowerCase() === email.trim().toLowerCase();
}
