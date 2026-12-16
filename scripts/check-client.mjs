import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Never log a matched value. CI builds use no repository secrets.
const keys = Object.entries(process.env)
  .filter(([name, value]) => !name.startsWith("NEXT_PUBLIC_") && /^(SUPABASE_SERVICE_ROLE_KEY|VAPID_PRIVATE_KEY|RESEND_API_KEY|ADMIN_PASSWORD_HASH|CRON_SECRET|ALERT_SIGNING_SECRET|TURNSTILE_SECRET_KEY)$/.test(name) && value.length >= 12)
  .map(([, value]) => value);
const patterns = /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|sb_secret_[\w-]{20,}|\bre_[\w-]{28,}|\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/;
const root = ".next/static";
const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter(f => f.isFile());
if (!files.length) throw new Error("No browser assets found");
for (const file of files) {
  const text = readFileSync(join(file.parentPath, file.name), "utf8");
  if (keys.some(key => text.includes(key)) || patterns.test(text) ||
      [...text.matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)].some(m => /"role"\s*:\s*"service_role"/.test(Buffer.from(m[1], "base64url").toString()))) {
    throw new Error("Possible secret in browser assets. Inspect locally.");
  }
}
console.log("Checked", files.length, "browser assets");
