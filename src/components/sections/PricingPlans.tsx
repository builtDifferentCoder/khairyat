"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { CURRENCY_OPTIONS, PLANS, type Currency } from "@/lib/pricing";

/** The PKR/USD toggle and the plan cards. Switching currency never reloads the page. */
export function PricingPlans({ initialCurrency }: { initialCurrency: Currency }) {
  const [currency, setCurrency] = useState<Currency>(initialCurrency);

  return (
    <div className="mt-8 flex flex-col gap-8">
      <div className="flex flex-col items-start gap-3">
        <SegmentedControl label="Show prices for" options={CURRENCY_OPTIONS} value={currency} onChange={setCurrency} />
        <p className="text-sm text-ink-700">
          The price depends on where <em>you</em> pay from, not where your parent lives.
        </p>
      </div>
      <ul className="grid gap-6 md:grid-cols-2" aria-live="polite">
        {PLANS.map((plan) => (
          <li key={plan.id}>
            <Card elevated={plan.id === "family"} className="flex h-full flex-col gap-6" data-plan={plan.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-2xl">{plan.name}</h3>
                {plan.badge && <Badge>{plan.badge}</Badge>}
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-ink-900" data-testid={`${plan.id}-monthly`}>
                  {plan.monthly[currency]}
                </p>
                <p className="mt-1 text-ink-700" data-testid={`${plan.id}-yearly`}>
                  or {plan.yearly[currency]}
                </p>
              </div>
              <ul className="flex flex-col gap-3">
                {plan.includes.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <Check aria-hidden="true" strokeWidth={1.5} className="mt-1 size-4 shrink-0 text-green-700" />
                    {item}
                  </li>
                ))}
              </ul>
              <ButtonLink href="#waitlist" variant={plan.id === "family" ? "primary" : "secondary"} className="mt-auto">
                Join the waitlist
              </ButtonLink>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
