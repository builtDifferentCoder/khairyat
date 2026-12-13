import { Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { resolveAlert } from "@/app/actions/alerts";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { InactiveLink, PublicLinkFrame } from "@/components/checkin/PublicLinkFrame";
import { PublicLinkForm } from "@/components/checkin/PublicLinkForm";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getAlert } from "@/lib/notifications/public-links";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "same-origin" };

async function Content({ params }: { params: PageProps<"/[locale]/alert/[token]">["params"] }) {
  const [{ token }, t] = await Promise.all([params, getTranslations()]);
  const link = await getAlert(token);
  if (!link) return <InactiveLink />;
  const { owner, row, time, zone } = link;
  const name = owner.display_name;
  const closed = row.resolved_at || row.checked_in_at;
  return (
    <PublicLinkFrame>
      <Badge tone={closed ? "success" : "error"} className="mt-3 self-start">
        {closed ? t("alerts.missed.closed", { name }) : t("alerts.missed.badge", { time })}
      </Badge>
      <h1 data-clear-state={Boolean(closed) || undefined} className="text-app-welcome">
        {closed ? t("alerts.missed.closed", { name }) : t("alerts.missed.title", { name })}
      </h1>
      {closed ? (
        <Notice tone="success">{row.checked_in_at ? t("alerts.missed.userConfirmed", { name }) : t("alerts.missed.contactConfirmed")}</Notice>
      ) : (
        <>
          <p className="text-lg text-text-muted">{t("alerts.missed.body", { name, time, zone })}</p>
          <div className="mt-2 flex flex-col gap-3">
            {owner.shared_phone && <ButtonLink href={`tel:${owner.shared_phone}`} className="py-4">
              <Phone aria-hidden="true" className="size-5" />{t("alerts.missed.call", { name })}
            </ButtonLink>}
            <PublicLinkForm action={resolveAlert.bind(null, token)} label={t("alerts.missed.reached")} variant="secondary" />
            <p className="text-sm text-text-muted">{t("alerts.missed.hint")}</p>
          </div>
        </>
      )}
      <p className="mt-auto border-t border-border pt-4 text-sm text-text-subtle md:mt-6">{t("foundation.safety")}</p>
    </PublicLinkFrame>
  );
}

export default function Page({ params }: PageProps<"/[locale]/alert/[token]">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content params={params} /></Suspense>;
}
