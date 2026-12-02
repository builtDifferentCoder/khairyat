// zod/mini: shared by the browser (instant feedback) and the server (the real check).
import * as z from "zod/mini";
import { toE164 } from "@/lib/phone";
import { PLAN_IDS, type PlanId } from "@/lib/pricing";
import type { ParentLanguage, TimingsInput } from "./types";

/**
 * Errors are codes, not text: each language shows its own message from
 * messages/<locale>.json (formErrors.<code>).
 */
export type FormErrorCode =
  | "name"
  | "whatsapp"
  | "email"
  | "language"
  | "timezone"
  | "time"
  | "minutes"
  | "reminderBeforeAlert"
  | "alertBeforeBackup"
  | "plan";

export const PARENT_LANGUAGES: ReadonlyArray<ParentLanguage> = ["en", "ur"];

/** Timezones offered in the form. Most parents live in Pakistan, so it comes first and is the default. */
export const TIMEZONES = [
  "Asia/Karachi",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Asia/Qatar",
  "Asia/Kolkata",
  "Europe/London",
  "Europe/Berlin",
  "America/Toronto",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Australia/Sydney",
] as const;

export const DEFAULT_TIMEZONE = "Asia/Karachi";
export const DEFAULT_CHECKIN_TIME = "09:00";
/** Defaults from docs/SPEC.md: reminder +2h, family alert +4h, backup +5h. */
export const DEFAULT_TIMINGS: TimingsInput = { reminder_after_min: 120, alert_after_min: 240, backup_after_min: 300 };
export const MIN_MINUTES = 15;
export const MAX_MINUTES = 720;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const name = z.string("name").check(z.trim(), z.minLength(1, "name"), z.maxLength(100, "name"));
const whatsapp = z.string("whatsapp").check(z.trim(), z.regex(/^\+?[\d\s().-]{7,20}$/, "whatsapp"));
const minutes = z.coerce
  .number("minutes")
  .check(z.refine(Number.isInteger, "minutes"), z.gte(MIN_MINUTES, "minutes"), z.lte(MAX_MINUTES, "minutes"));

export const loginSchema = z.object({
  email: z.string("email").check(z.trim(), z.toLowerCase(), z.maxLength(254, "email"), z.refine((v) => EMAIL.test(v), "email")),
});

export const planSchema = z.object({
  plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]], "plan"),
});

export const parentSchema = z.object({
  name,
  whatsapp,
  language: z.enum(["en", "ur"], "language"),
  timezone: z.enum(TIMEZONES, "timezone"),
  // <input type="time"> may send seconds ("09:00:00").
  checkin_time: z.string("time").check(z.regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "time")),
});

export const timingsSchema = z.object({
  reminder_after_min: minutes,
  alert_after_min: minutes,
  backup_after_min: minutes,
});

export const contactSchema = z.object({
  name,
  whatsapp,
  email: z
    .string("email")
    .check(z.trim(), z.toLowerCase(), z.maxLength(254, "email"), z.refine((v) => v === "" || EMAIL.test(v), "email")),
});

export type FieldErrors<K extends string = string> = Partial<Record<K, FormErrorCode>>;

/** First error code per field, for showing under each input. */
export function fieldErrors<K extends string>(error: z.core.$ZodError): FieldErrors<K> {
  const out: FieldErrors<K> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as K | undefined;
    if (key && !out[key]) out[key] = issue.message as FormErrorCode;
  }
  return out;
}

/**
 * The escalation must happen in order: reminder < family alert < backup alert.
 * Returns the error for the field that breaks the order (empty when fine).
 */
export function timingErrors(t: TimingsInput): FieldErrors<keyof TimingsInput> {
  if (t.alert_after_min <= t.reminder_after_min) return { alert_after_min: "reminderBeforeAlert" };
  if (t.backup_after_min <= t.alert_after_min) return { backup_after_min: "alertBeforeBackup" };
  return {};
}

/** Parent numbers without a country code are read as Pakistani numbers. */
export function normaliseWhatsapp(raw: string): string | null {
  return toE164(raw, "Pakistan");
}

/** "09:00:00" → "09:00" */
export function normaliseTime(value: string): string {
  return value.slice(0, 5);
}

/** Reads the named string fields from a form. */
export function formValues<K extends string>(formData: FormData, keys: ReadonlyArray<K>): Partial<Record<K, string>> {
  const out: Partial<Record<K, string>> = {};
  for (const key of keys) {
    const v = formData.get(key);
    if (typeof v === "string") out[key] = v;
  }
  return out;
}
