import { z } from "zod";

export const usernameField = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/);
export const modeField = z.enum(["login", "signup", "google", "recover", "rotate", "add"]);
export type Mode = z.infer<typeof modeField>;
export type Problem = "invalid" | "taken" | "weak" | "wrong" | "badKey" | "limit" | "unavailable" | "provider" | "challenge";
export type Outcome = { problem: Problem; siteKey?: string } | { next: string; key?: string; username?: string };
export const syntheticDomain = "@users.khairyat.invalid";
export const visibleEmail = (email?: string | null) => email && !email.toLowerCase().endsWith(syntheticDomain) ? email : null;

const common = new Set([
  "password", "password1", "passw0rd", "qwerty", "qwertyuiop", "qwerty1234", "letmein",
  "welcome", "iloveyou", "admin", "administrator", "abcdefghij", "qwertyuiopasdfghjkl",
  "1234567890", "12345678910", "0987654321", "1234512345", "123456789", "123456",
  "abc123", "abc123abc123", "1q2w3e4r5t", "qweasdzxc", "changeme", "khairyat",
  "football", "monkey", "sunshine", "princess", "superman", "pakistan", "dragon",
]);
export function strongPassword(value: string) {
  const lower = value.toLowerCase();
  return Array.from(value).length >= 10 && new TextEncoder().encode(value).length <= 72 &&
    !/(.)\1{7}/u.test(lower) && !common.has(lower) && !common.has(lower.replace(/[\d\W_]+$/, ""));
}
