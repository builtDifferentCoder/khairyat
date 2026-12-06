import { headers } from "next/headers";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { COUNTRY_HEADER, defaultCurrency } from "@/lib/pricing";
import { PricingTable } from "./PricingTable";
import { Section } from "./Section";

/** Reads the visitor's country per request; streams into the static shell (USD until then). */
async function TableForVisitor() {
  const country = (await headers()).get(COUNTRY_HEADER);
  return <PricingTable initialCurrency={defaultCurrency(country)} />;
}

export function Pricing() {
  const t = useTranslations("pricing");
  return (
    <Section id="pricing" title={t("title")} headingClassName="mb-3 text-center">
      <Suspense fallback={<PricingTable initialCurrency="usd" />}>
        <TableForVisitor />
      </Suspense>
    </Section>
  );
}
