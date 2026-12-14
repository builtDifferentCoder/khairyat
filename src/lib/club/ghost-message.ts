import { z } from "zod";

export const ghostMessage = z.string().trim().min(1).max(500);

const base64 = /^[A-Za-z0-9+/]+={0,2}$/;
const encoded = (max: number) => z.string().min(4).max(max).regex(base64);
export const ghostKey = z.object({ key: encoded(88).length(88) }).strict();
export const ghostCiphertext = z.object({
  iv: encoded(16).length(16),
  ciphertext: encoded(2048),
}).strict();
export type GhostCiphertext = z.infer<typeof ghostCiphertext>;

const contactPatterns = [
  /\b[\w.%+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}\b/giu,
  /\b(?:https?:\/\/|www\.)[^\s<>]+|\b[\p{L}\d]+(?:[.-][\p{L}\d]+)*\.(?:com|net|org|io|me|app|info|dev|co|uk|pk|in|gov|edu|ly|gg|xyz|de|fr|ca|us|au|ae|ng|br|ru|jp|cn)\b(?:\/[^\s<>]*)?/giu,
  /(?<![\p{L}\d_])@[\p{L}\d_][\p{L}\d_.-]*/giu,
];
const phonePattern = /(?<![\p{L}\d])(?:\+\s*\d|\(\d|\d)[\d ()\-.\u00a0]{5,}\d(?![\p{L}\d])/gu;

function termPattern(terms: readonly string[]) {
  const escaped = terms.filter((term) => term.trim()).map((term) =>
    term.trim().split(/\s+/u).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"));
  return escaped.length ? new RegExp(`(?<![\\p{L}\\d])(?:${escaped.join("|")})(?![\\p{L}\\d])`, "giu") : null;
}

export function filterGhostMessage(message: string, terms: readonly string[]) {
  const blocked = termPattern(terms);
  const hits = [...contactPatterns, ...(blocked ? [blocked] : [])]
    .flatMap((pattern) => [...message.matchAll(pattern)]);
  for (const match of message.matchAll(phonePattern)) {
    const digits = match[0].replace(/\D/g, "").length;
    if (digits >= 7 && digits <= 15 && !/^\d{4}-\d{2}-\d{2}$/.test(match[0])) hits.push(match);
  }
  const ranges: { start: number; end: number }[] = [];
  for (const hit of hits.sort((a, b) => a.index - b.index)) {
    const end = hit.index + hit[0].length;
    const previous = ranges.at(-1);
    if (previous && previous.end >= hit.index) previous.end = Math.max(previous.end, end);
    else ranges.push({ start: hit.index, end });
  }
  let cursor = 0;
  let display = "";
  for (const range of ranges) {
    display += `${message.slice(cursor, range.start)}•••`;
    cursor = range.end;
  }
  return { display: display + message.slice(cursor), warnings: ranges.length > 0 };
}

const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const decode = (text: string) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
const payloadContext = (room: string, sender: string) => new TextEncoder().encode(`ghost:${room}:${sender}`);

export async function createGhostKeyPair() {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]);
  const publicKey = encode(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
  return { privateKey: pair.privateKey, publicKey };
}

export async function deriveGhostKey(privateKey: CryptoKey, remoteKey: string) {
  const publicKey = await crypto.subtle.importKey("raw", decode(ghostKey.parse({ key: remoteKey }).key),
    { name: "ECDH", namedCurve: "P-256" }, false, []);
  return crypto.subtle.deriveKey({ name: "ECDH", public: publicKey }, privateKey,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encryptGhostMessage(key: CryptoKey, room: string, sender: string, text: string): Promise<GhostCiphertext> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: payloadContext(room, sender) }, key,
    new TextEncoder().encode(ghostMessage.parse(text)));
  return { iv: encode(iv), ciphertext: encode(new Uint8Array(bytes)) };
}

export async function decryptGhostMessage(key: CryptoKey, room: string, sender: string, input: unknown) {
  const { iv, ciphertext } = ghostCiphertext.parse(input);
  const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(iv), additionalData: payloadContext(room, sender) }, key,
    decode(ciphertext));
  return ghostMessage.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}
