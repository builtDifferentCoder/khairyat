import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { answerInvite } from "@/app/actions/alerts";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { InactiveLink, PublicLinkFrame } from "@/components/checkin/PublicLinkFrame";
import { PublicLinkForm } from "@/components/checkin/PublicLinkForm";
import { Card } from "@/components/ui/Card";
import { TextLink } from "@/components/ui/TextLink";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getInvitation } from "@/lib/notifications/public-links";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "same-origin" };

async function Invitation({ params, searchParams }: PageProps<"/[locale]/invite/[token]">) {
  const [{ token }, t] = await Promise.all([params, getTranslations("alerts.invite")]);
  const link = await getInvitation(token);
  if (!link) return <InactiveLink />;
  const name = link.owner.display_name;
  return (
    <PublicLinkFrame warm>
      <div aria-hidden="true" className="mt-5 grid size-20 place-items-center rounded-card bg-sun font-display text-app-welcome font-heavy text-on-bright">
        {Array.from(name)[0]?.toUpperCase()}
      </div>
      <h1 className="text-app-heading">{t("title", { name })}</h1>
      <p className="text-lg text-text-muted">{t("body", { name })}</p>
      <Card className="flex flex-col gap-1 p-4">
        <h2 className="font-sans text-md font-bold">{t("agreement")}</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm text-text-muted">
          <li>{t("onlyOnMiss", { name })}</li>
          <li>{t("noOtherMessages")}</li>
          <li>{t("canLeave")}</li>
        </ul>
      </Card>
      <div className="mt-auto pt-5 md:mt-3">
        <PublicLinkForm action={answerInvite.bind(null, token)} label={t("accept")} preferDecline={(await searchParams).decline === "1"} decline>
          <p className="text-center text-sm text-text-muted">{t("faster")} <TextLink href="/welcome" className="font-bold">{t("getApp")}</TextLink></p>
        </PublicLinkForm>
      </div>
    </PublicLinkFrame>
  );
}

export default function Page(props: PageProps<"/[locale]/invite/[token]">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Invitation {...props} /></Suspense>;
}
