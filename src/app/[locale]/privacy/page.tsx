// DRAFT — have this reviewed by a lawyer before launch.
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { LegalPage } from "@/components/sections/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";
import { pageAlternates } from "@/lib/site-url";

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.privacy" });
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: pageAlternates(locale, "/privacy") };
}

const rich = {
  b: (chunks: ReactNode) => <strong>{chunks}</strong>,
  email: () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>,
};

export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacy">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("legal.privacy");

  return (
    <LegalPage current="/privacy" title={t("title")}>
      <p>{t("intro")}</p>

      <h2 id="collect">{t("collect.title")}</h2>
      <ul>
        {(["you", "parent", "contacts", "replies", "payment"] as const).map((k) => (
          <li key={k}>{t.rich(`collect.${k}`, rich)}</li>
        ))}
      </ul>
      <p>{t("collect.waitlist")}</p>

      <h2 id="why">{t("why.title")}</h2>
      <ul>
        {(["send", "show", "account", "contact", "secure"] as const).map((k) => (
          <li key={k}>{t(`why.${k}`)}</li>
        ))}
      </ul>

      <h2 id="processors">{t("processors.title")}</h2>
      <p>{t("processors.intro")}</p>
      <div className="overflow-x-auto rounded-control border border-border">
        <table aria-labelledby="processors" className="w-full border-y-2 border-border">
          <tbody className="divide-y divide-border">
            {(["meta", "supabase", "vercel", "resend", "lemon", "safepay"] as const).map((k) => (
              <tr key={k}><td className="py-3">{t.rich(`processors.${k}`, rich)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>{t("processors.abroad")}</p>

      <h2 id="never">{t("never.title")}</h2>
      <ul>
        <li>{t("never.sell")}</li>
        <li>{t("never.marketing")}</li>
      </ul>

      <h2 id="retention">{t("retention.title")}</h2>
      <p>
        {t("retention.account")} <strong>{t("retention.todo")}</strong>
      </p>
      <p>{t("retention.waitlist")}</p>

      <h2 id="deletion">{t("deletion.title")}</h2>
      <p>{t.rich("deletion.body", rich)}</p>

      <h2 id="age">{t("age.title")}</h2>
      <p>{t("age.body")}</p>

      <h2 id="contact">{t("contact.title")}</h2>
      <p>{t.rich("contact.body", rich)}</p>
    </LegalPage>
  );
}
