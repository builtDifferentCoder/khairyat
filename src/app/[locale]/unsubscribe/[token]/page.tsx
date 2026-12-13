import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { stopAlerts } from "@/app/actions/alerts";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { InactiveLink, PublicLinkFrame } from "@/components/checkin/PublicLinkFrame";
import { PublicLinkForm } from "@/components/checkin/PublicLinkForm";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getUnsubscribeLink } from "@/lib/notifications/public-links";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "same-origin" };

async function Content({ params }: { params: PageProps<"/[locale]/unsubscribe/[token]">["params"] }) {
  const [{ token }, t] = await Promise.all([params, getTranslations("alerts.email")]);
  const link = await getUnsubscribeLink(token);
  if (!link) return <InactiveLink />;
  const name = link.owner.display_name;
  const stopped = link.person.status === "removed";
  return (
    <PublicLinkFrame>
      <h1 data-clear-state={stopped || undefined} className="mt-6 text-app-heading">{t(stopped ? "stopped" : "unsubscribe", { name })}</h1>
      {!stopped && <PublicLinkForm action={stopAlerts.bind(null, token)} label={t("stop")} variant="secondary" />}
    </PublicLinkFrame>
  );
}

export default function Page({ params }: PageProps<"/[locale]/unsubscribe/[token]">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content params={params} /></Suspense>;
}
