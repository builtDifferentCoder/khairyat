"use server";

import { toE164 } from "@/lib/phone";
import { getWaitlistStore } from "@/lib/waitlist-store";
import {
  DUPLICATE_MESSAGE,
  fieldErrors,
  HONEYPOT,
  MESSAGES,
  TRY_AGAIN_MESSAGE,
  waitlistFields,
  type FieldErrors,
  type FieldName,
} from "@/lib/waitlist-schema";

export type WaitlistState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "invalid"; errors: FieldErrors; values: Partial<Record<FieldName, string>> }
  | { status: "duplicate"; message: string; values: Partial<Record<FieldName, string>> }
  | { status: "error"; message: string; values: Partial<Record<FieldName, string>> };

function values(formData: FormData): Partial<Record<FieldName, string>> {
  const out: Partial<Record<FieldName, string>> = {};
  for (const key of ["name", "email", "whatsapp", "country", "city"] as const) {
    const v = formData.get(key);
    if (typeof v === "string") out[key] = v;
  }
  return out;
}

export async function joinWaitlist(_prev: WaitlistState, formData: FormData): Promise<WaitlistState> {
  // Bots fill every field. Pretend it worked and save nothing.
  const trap = formData.get(HONEYPOT);
  if (typeof trap === "string" && trap.trim() !== "") return { status: "success" };

  const submitted = values(formData);
  const parsed = waitlistFields.safeParse(submitted);
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error), values: submitted };

  const whatsapp = toE164(parsed.data.whatsapp, parsed.data.country);
  if (!whatsapp) return { status: "invalid", errors: { whatsapp: MESSAGES.whatsapp }, values: submitted };

  const store = getWaitlistStore();
  if (!store) return { status: "error", message: TRY_AGAIN_MESSAGE, values: submitted };

  try {
    const result = await store.insert({
      name: parsed.data.name,
      email: parsed.data.email,
      whatsapp_number: whatsapp,
      payer_country: parsed.data.country,
      parent_city: parsed.data.city,
    });
    if (result === "ok") return { status: "success" };
    if (result === "duplicate") return { status: "duplicate", message: DUPLICATE_MESSAGE, values: submitted };
  } catch (error) {
    console.error("[waitlist] Unexpected error:", error);
  }
  return { status: "error", message: TRY_AGAIN_MESSAGE, values: submitted };
}
