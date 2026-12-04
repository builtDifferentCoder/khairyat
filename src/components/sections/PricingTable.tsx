"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/lib/cn";
import { CURRENCY_OPTIONS, FEATURES, PLAN_IDS, PRICES, type Currency } from "@/lib/pricing";

const [, , daily, alerts, weekly, voice] = FEATURES;

export function PricingTable({ initialCurrency, showWaitlist = true }: { initialCurrency: Currency; showWaitlist?: boolean }) {
  const t = useTranslations("pricing");
  const [currency, setCurrency] = useState<Currency>(initialCurrency);
  const helperId = useId();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p id={helperId}>{t("helper")}</p>
        <SegmentedControl label={t("currency")} options={CURRENCY_OPTIONS} value={currency} onChange={setCurrency} describedBy={helperId} />
      </div>
      <div aria-live="polite" className="grid gap-6 md:grid-cols-2">
        {PLAN_IDS.map((plan) => {
          const family = plan === "family";
          return (
            <section key={plan} className={cn("flex flex-col items-start gap-4 rule-block border-border-strong p-7", family ? "bg-indigo text-text-on-color" : "bg-surface")}>
              <h3 className="text-3xl">{t(plan)}</h3>
              <div>
                <p><span data-testid={`${plan}-monthly`} className="font-mono text-3xl font-bold md:text-4xl">{PRICES.monthly[plan][currency]}</span>{" "}{t("period.monthly")}</p>
                <p className="font-mono"><span data-testid={`${plan}-yearly`}>{PRICES.yearly[plan][currency]}</span>{t("period.yearly")}</p>
              </div>
              <ul className="grid gap-1">
                <li>{t("coverage", { parents: FEATURES[0].values[plan], contacts: FEATURES[1].values[plan] })}</li>
                {family ? (
                  <>
                    <li>{t(`rows.${weekly.key}`)}</li>
                    <li>{t(`rows.${voice.key}`)}{" "}{t("comingSoon")}</li>
                  </>
                ) : (
                  <>
                    <li>{t(`rows.${daily.key}`)}</li>
                    <li>{t(`rows.${alerts.key}`)}</li>
                  </>
                )}
              </ul>
              {showWaitlist && (
                <ButtonLink href="#waitlist" variant={family ? "inverse" : "primary"} aria-label={t("ctaPlan", { plan: t(plan) })}>
                  {t("cta")}
                </ButtonLink>
              )}
            </section>
          );
        })}
      </div>
      <p className="text-sm">{t("footnote")}</p>
    </div>
  );
}
