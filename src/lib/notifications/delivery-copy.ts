import { createTranslator } from "next-intl";
import messages from "../../../messages/en.json";
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from "@/lib/site";
import { tokens } from "@/styles/tokens";

const t = createTranslator({ locale: "en", messages });
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);

export function emailNotice(body: string, unsubscribe: string | undefined, cta?: { label: string; url: string }, decline?: { label: string; url: string }) {
  const safety = t("foundation.safety");
  const stop = t("alerts.email.stop");
  const { color } = tokens;
  const actions = [cta, decline].filter(item => item !== undefined);
  const text = [body, ...actions.map(item => item.label + ": " + item.url), safety, unsubscribe && `${stop}: ${unsubscribe}`].filter(Boolean).join("\n\n");
  const html = `<div style="background:${color["bg-warm"].light};color:${color.text.light};padding:24px;font:16px/1.55 system-ui,sans-serif">
    <div style="max-width:520px;margin:auto;background:${color.surface.light};padding:24px">
      <p><img src="${SITE_URL}/brand/khairyat-logo-wordmark-plum.png" alt="${SITE_NAME}" width="180" style="display:block;width:180px;max-width:100%;height:auto" /></p>
      <p>${escapeHtml(body)}</p>
      ${actions.map(cta => `<p><a href="${escapeHtml(cta.url)}" style="background:${color.coral.light};color:${color["on-bright"].light};padding:12px;display:inline-block;text-decoration:none;font-weight:bold">${escapeHtml(cta.label)}</a></p>`).join("")}
      <p>${escapeHtml(safety)}</p>
      <p>${unsubscribe ? `<a href="${escapeHtml(unsubscribe)}">${escapeHtml(stop)}</a> · ` : ""}<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>
    </div>
  </div>`;
  return { text, html };
}

export { t as deliveryText };
