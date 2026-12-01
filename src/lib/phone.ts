import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import type { PAYER_COUNTRIES } from "./waitlist-schema";

const COUNTRY_CODES: Record<(typeof PAYER_COUNTRIES)[number], CountryCode | undefined> = {
  Pakistan: "PK",
  UAE: "AE",
  "Saudi Arabia": "SA",
  UK: "GB",
  USA: "US",
  Canada: "CA",
  Other: undefined,
};

/**
 * Normalises a phone number to E.164 (e.g. "+923001234567").
 * Numbers without a "+" are read as local numbers in the payer's country.
 * Returns null if the number isn't valid.
 */
export function toE164(raw: string, payerCountry?: (typeof PAYER_COUNTRIES)[number]): string | null {
  const input = raw.trim().replace(/^00/, "+");
  const phone = parsePhoneNumberFromString(input, payerCountry ? COUNTRY_CODES[payerCountry] : undefined);
  return phone?.isValid() ? phone.number : null;
}
