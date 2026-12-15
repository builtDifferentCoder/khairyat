import { randomInt } from "node:crypto";
import { compare, hash } from "bcryptjs";

// 24 independent symbols from a 31-symbol alphabet give almost 119 bits.
const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function generateKey() {
  const groups = Array.from({ length: 6 }, () =>
    Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join(""));
  return "KHR-" + groups.join("-");
}
export const hashKey = (key: string) => hash(key, 12);
export function matchesKey(value: string, digest: string) {
  const key = value.trim().toUpperCase();
  return /^KHR(?:-[2-9A-HJKMNP-Z]{4}){6}$/.test(key) && compare(key, digest);
}
