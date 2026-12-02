import type { WaitlistEntry } from "./store";

export const waitlistCsvHeader = "name,email,whatsapp_number,payer_country,parent_city,created_at\r\n";

export function waitlistCsvRow(entry: WaitlistEntry) {
  return [entry.name, entry.email, entry.whatsapp_number, entry.payer_country, entry.parent_city, entry.created_at].map((value) => {
    const text = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(value) ? `'${value}` : value;
    return `"${text.replaceAll('"', '""')}"`;
  }).join(",") + "\r\n";
}
