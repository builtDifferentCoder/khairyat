import { syntheticDomain } from "@/lib/auth/account";
import { z } from "zod";

export const timeZone = z.string().trim().max(80).refine((value) => {
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return !/^[+-]/.test(value); }
  catch { return false; }
});

export const scheduleFields = z.object({
  display_name: z.string().trim().min(1).max(80),
  timezone: timeZone,
  checkin_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  reminder_after_minutes: z.coerce.number().int().min(1).max(1439),
  alert_after_minutes: z.coerce.number().int().min(2).max(1440),
}).refine((input) => input.reminder_after_minutes < input.alert_after_minutes);

export const personFields = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()).refine(value => !value.endsWith(syntheticDomain)),
  relationship: z.string().trim().max(80).transform((value) => value || null),
});

export const pauseField = z.iso.date();
