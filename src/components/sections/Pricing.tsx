import { headers } from "next/headers";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { COUNTRY_HEADER, defaultCurrency } from "@/lib/pricing";
import { PricingPlans } from "./PricingPlans";

/** Reads the visitor's country per request; streams into the static shell. */
async function PlansForVisitor() {
  const country = (await headers()).get(COUNTRY_HEADER);
  return <PricingPlans initialCurrency={defaultCurrency(country)} />;
}

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="bg-paper-100 py-16 md:py-24">
      <Container>
        <h2 id="pricing-heading" className="text-3xl md:text-4xl">
          Less than a cup of chai a week.
        </h2>
        <Suspense fallback={<PricingPlans initialCurrency="usd" />}>
          <PlansForVisitor />
        </Suspense>
        <p className="mt-8 max-w-text text-ink-700">
          7-day free trial. Cancel anytime. In Pakistan, pay by card, JazzCash or Easypaisa.
        </p>
      </Container>
    </section>
  );
}
