"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { hasAdminAccess } from "@/lib/admin/access";
import { getSession, type Session } from "@/lib/auth/session";
import type { FormState } from "@/lib/dashboard/form-state";
import {
  addContactOp,
  addParentOp,
  choosePlanOp,
  deleteConfirmed,
  moveContactOp,
  removeContactOp,
  updateContactOp,
  updateParentOp,
  type ContactField,
  type ParentField,
} from "@/lib/dashboard/operations";

/** Every action re-reads the session itself: it never trusts the browser. */
async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect({ href: "/login", locale: await getLocale() });
  if (session && hasAdminAccess(session.user.email, Boolean(session.user.emailVerified))) {
    redirect({ href: "/admin", locale: await getLocale() });
  }
  return session as Session;
}


export async function choosePlan(_prev: FormState<"plan">, formData: FormData): Promise<FormState<"plan">> {
  const { store } = await requireSession();
  return await choosePlanOp(store, formData);
}

export async function addParent(_prev: FormState<ParentField>, formData: FormData): Promise<FormState<ParentField>> {
  const { store } = await requireSession();
  return await addParentOp(store, formData);
}

export async function updateParent(_prev: FormState<ParentField>, formData: FormData): Promise<FormState<ParentField>> {
  const { store } = await requireSession();
  return await updateParentOp(store, formData);
}

export async function addContact(_prev: FormState<ContactField>, formData: FormData): Promise<FormState<ContactField>> {
  const { store } = await requireSession();
  const state = await addContactOp(store, formData);
  // During onboarding, stay on step 3 so more contacts can be added before "Finish".
  if (state.status === "saved" && formData.get("onboarding") === "1") {
    redirect({ href: { pathname: "/dashboard", query: { setup: "contacts" } }, locale: await getLocale() });
  }
  return state;
}

export async function updateContact(
  _prev: FormState<ContactField>,
  formData: FormData,
): Promise<FormState<ContactField>> {
  const { store } = await requireSession();
  return await updateContactOp(store, formData);
}

export async function removeContact(formData: FormData): Promise<void> {
  const { store } = await requireSession();
  await removeContactOp(store, String(formData.get("contactId") ?? ""));
}

export async function moveContact(formData: FormData): Promise<void> {
  const { store } = await requireSession();
  const direction = formData.get("direction") === "up" ? "up" : "down";
  await moveContactOp(store, String(formData.get("contactId") ?? ""), direction);
}

/** "Delete my account": the typed email must match. Deletes every row and the login. */
export async function deleteAccount(_prev: FormState<"confirm">, formData: FormData): Promise<FormState<"confirm">> {
  const session = await requireSession();
  const typed = String(formData.get("confirm") ?? "");
  if (!deleteConfirmed(typed, session.user.email)) {
    return { status: "error", problem: "confirm", values: { confirm: typed } };
  }
  try {
    await session.store.deleteAccount();
  } catch (error) {
    console.error("[dashboard] Account deletion failed:", error);
    return { status: "error", problem: "save", values: { confirm: typed } };
  }
  try {
    await session.signOut();
  } catch {
    // The login is already gone; the session cookie is cleared either way.
  }
  redirect({ href: { pathname: "/login", query: { status: "deleted" } }, locale: await getLocale() });
  return { status: "idle" };
}
