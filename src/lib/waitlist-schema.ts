// zod/mini: the same validation as zod, but tree-shakable, so the browser bundle stays small.
import * as z from "zod/mini";

/** Stored values for "Where you live" (docs/content.md). Labels are translated in messages/*.json. */
export const PAYER_COUNTRIES = ["Pakistan", "UAE", "Saudi Arabia", "UK", "USA", "Canada", "Other"] as const;

/**
 * Validation errors are codes, not English text: each language shows its own
 * message from messages/<locale>.json (waitlist.errors.<code>).
 */
export type ErrorCode = "name" | "email" | "whatsapp" | "country" | "city";

/** Fields shared by the browser and the server. Phone normalising is added on the server. */
export const waitlistFields = z.object({
  name: z.string("name").check(z.trim(), z.minLength(1, "name"), z.maxLength(100, "name")),
  email: z.string("email").check(z.trim(), z.toLowerCase(), z.maxLength(254, "email"), z.email("email")),
  whatsapp: z.string("whatsapp").check(z.trim(), z.regex(/^\+?[\d\s().-]{7,20}$/, "whatsapp")),
  country: z.enum(PAYER_COUNTRIES, "country"),
  city: z.string("city").check(z.trim(), z.minLength(1, "city"), z.maxLength(100, "city")),
});

export type WaitlistFields = z.infer<typeof waitlistFields>;
export type FieldName = keyof WaitlistFields;
export type FieldErrors = Partial<Record<FieldName, ErrorCode>>;

/** First error code per field, for showing under each input. */
export function fieldErrors(error: z.core.$ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as FieldName | undefined;
    if (key && !out[key]) out[key] = issue.message as ErrorCode;
  }
  return out;
}

/** Honeypot input name. Real people never see or fill it. */
export const HONEYPOT = "company";
