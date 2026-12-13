import { createECDH } from "node:crypto";

const publicPattern = /^[A-Za-z0-9_-]{87}$/;
const privatePattern = /^[A-Za-z0-9_-]{43}$/;

export function vapidConfiguration(env: Record<string, string | undefined> = process.env) {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || env.VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return { error: "missing" } as const;
  if (!publicPattern.test(publicKey) || !privatePattern.test(privateKey) || !/^(mailto:|https:\/\/).+/.test(subject) ||
      !URL.canParse(subject)) return { error: "invalid" } as const;
  try {
    const curve = createECDH("prime256v1");
    curve.setPrivateKey(Buffer.from(privateKey, "base64url"));
    if (curve.getPublicKey().toString("base64url") === publicKey) return { publicKey, privateKey, subject } as const;
  } catch {
    // Invalid P-256 scalar. The caller only needs the configuration status.
  }
  return { error: "invalid" } as const;
}

export function subscriptionPublicKey(test: boolean) {
  // Standard generator point, used for mocked browser subscriptions only.
  if (test) return "BGsX0fLhLEJH-Lzm5WOkQPJ3A32BLeszoPShOUXYmMKWT-NC4v4af5uO5-tKfA-eFivOM1drMV7Oy7ZAaDe_UfU";
  return vapidConfiguration().publicKey;
}
