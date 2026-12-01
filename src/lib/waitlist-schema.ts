import { z } from "zod";

/** Options for "Where do you live?", word for word from docs/content.md. */
export const PAYER_COUNTRIES = ["Pakistan", "UAE", "Saudi Arabia", "UK", "USA", "Canada", "Other"] as const;

// TODO(copy): docs/content.md has no validation messages; these are placeholders for the owner to confirm.
export const MESSAGES = {
  name: "Please enter your name.",
  email: "Please enter a valid email address.",
  whatsapp: "Please enter a WhatsApp number, including the country code if you live outside Pakistan.",
  country: "Please choose where you live.",
  city: "Please enter the city where your parent lives.",
} as const;

/** Fields shared by the browser and the server. Phone normalising is added on the server. */
export const waitlistFields = z.object({
  name: z.string().trim().min(1, MESSAGES.name).max(100, MESSAGES.name),
  email: z.string().trim().toLowerCase().pipe(z.email(MESSAGES.email)).pipe(z.string().max(254, MESSAGES.email)),
  whatsapp: z
    .string()
    .trim()
    .regex(/^\+?[\d\s().-]{7,20}$/, MESSAGES.whatsapp),
  country: z.enum(PAYER_COUNTRIES, MESSAGES.country),
  city: z.string().trim().min(1, MESSAGES.city).max(100, MESSAGES.city),
});

export type WaitlistFields = z.infer<typeof waitlistFields>;
export type FieldName = keyof WaitlistFields;
export type FieldErrors = Partial<Record<FieldName, string>>;

/** First error message per field, for showing under each input. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as FieldName | undefined;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

// TODO(copy): these two messages are not in docs/content.md; written for the owner to confirm.
export const TRY_AGAIN_MESSAGE = "Sorry, we couldn’t save your details right now. Please try again later.";
export const DUPLICATE_MESSAGE = "You’re already on the list with this email. We’ll be in touch.";

/** Honeypot input name. Real people never see or fill it. */
export const HONEYPOT = "company";

/** Success message, word for word from docs/content.md. */
export const SUCCESS_MESSAGE =
  "You’re on the list. We’ll message you on WhatsApp when Khairiyat opens in your area.";
