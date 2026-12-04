// DRAFT — have this reviewed by a lawyer before launch.
import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { LegalPage } from "@/components/sections/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";
import { pageAlternates } from "@/lib/site-url";

export async function generateMetadata({ params }: PageProps<"/[locale]/terms">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.terms" });
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: pageAlternates(locale, "/terms") };
}

const rich = {
  b: (chunks: ReactNode) => <strong>{chunks}</strong>,
  email: () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>,
};

export default async function TermsPage({ params }: PageProps<"/[locale]/terms">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("legal.terms");

  return (
    <LegalPage title={t("title")}>
      <div
        role="note"
        aria-labelledby="not-emergency"
        className="mt-8 flex gap-4 border-s-2 border-alert bg-bg-subtle p-5 text-text"
      >
        <TriangleAlert aria-hidden="true" strokeWidth={1.5} className="mt-1 size-5 shrink-0 text-alert-text" />
        <div>
          <p id="not-emergency" className="font-semibold">
            {t("notice.title")}
          </p>
          <p className="mt-2">{t.rich("notice.body", rich)}</p>
        </div>
      </div>

      <p>{t("intro")}</p>

      <h2>{t("service.title")}</h2>
      <p>{t("service.body")}</p>

      <h2>{t("limits.title")}</h2>
      <ul>
        {(["delivery", "signal", "medical", "consent"] as const).map((k) => (
          <li key={k}>{t.rich(`limits.${k}`, rich)}</li>
        ))}
      </ul>

      <h2>{t("emergencies.title")}</h2>
      <p>{t.rich("emergencies.body", rich)}</p>

      <h2>{t("subscriptions.title")}</h2>
      <ul>
        {(["trial", "renew", "prices"] as const).map((k) => (
          <li key={k}>{t(`subscriptions.${k}`)}</li>
        ))}
      </ul>

      <h2>{t("cancel.title")}</h2>
      <p>{t("cancel.body")}</p>

      <h2>{t("refunds.title")}</h2>
      <p>
        <strong>{t("refunds.todo")}</strong>
      </p>

      <h2>{t("use.title")}</h2>
      <ul>
        {(["consent", "abuse", "misuse"] as const).map((k) => (
          <li key={k}>{t(`use.${k}`)}</li>
        ))}
      </ul>
      <p>{t("use.suspend")}</p>

      <h2>{t("changes.title")}</h2>
      <p>{t("changes.body")}</p>

      <h2>{t("contact.title")}</h2>
      <p>{t.rich("contact.body", rich)}</p>
    </LegalPage>
  );
}
