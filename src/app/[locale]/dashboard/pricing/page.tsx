import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PricingTable } from "@/components/sections/PricingTable";
import { TextLink } from "@/components/ui/TextLink";
import { redirect } from "@/i18n/navigation";
import { getPageSession, visitorCountry } from "@/lib/auth/session";
import { defaultCurrency } from "@/lib/pricing";
import DashboardLoading from "../loading";

export async function generateMetadata({ params }: PageProps<"/[locale]/dashboard/pricing">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "app" });
  return { title: t("pricing"), robots: { index: false } };
}

async function PricingContent({ locale }: { locale: string }) {
  const [session, country, t] = await Promise.all([getPageSession(), visitorCountry(), getTranslations("app")]);
  if (!session) return redirect({ href: "/login", locale });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-3xl">{t("pricing")}</h1>
        <TextLink href="/dashboard/settings#settings-plan">{t("currentPlan")}</TextLink>
      </div>
      <div className="overflow-x-auto">
        <PricingTable initialCurrency={defaultCurrency(country)} showWaitlist={false} />
      </div>
    </div>
  );
}

export default async function DashboardPricingPage({ params }: PageProps<"/[locale]/dashboard/pricing">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <Suspense fallback={<DashboardLoading />}>
      <PricingContent locale={locale} />
    </Suspense>
  );
}
