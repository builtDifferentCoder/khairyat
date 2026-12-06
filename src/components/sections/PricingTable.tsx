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
  const alternateCurrency = currency === "pkr" ? "usd" : "pkr";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-4 text-center text-text-muted">
        <p id={helperId}>{t("helper")}</p>
        <SegmentedControl label={t("currency")} options={CURRENCY_OPTIONS} value={currency} onChange={setCurrency} describedBy={helperId} />
      </div>
      <div aria-live="polite" className="flex flex-wrap justify-center gap-6">
        {PLAN_IDS.map((plan) => {
          const family = plan === "family";
          return (
            <section key={plan} className={cn("flex w-full max-w-plan-card flex-col gap-4 rounded-card p-space-34px", family ? "bg-coral text-on-bright" : "rule-block border-border bg-bg")}>
              <h3 className="text-block font-extrabold">{t(plan)}</h3>
              <div>
                <p><span data-testid={`${plan}-monthly`} className="font-mono text-3xl font-heavy md:text-4xl">{PRICES.monthly[plan][currency]}</span>{" "}{t("period.monthlyDisplay")}</p>
                <p className="text-small font-semibold">{t(`alternate.${alternateCurrency}`, { price: PRICES.monthly[plan][alternateCurrency] })}</p>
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
                <ButtonLink href="#waitlist" variant={family ? "surface" : "secondary"} className="mt-auto w-full" aria-label={t("ctaPlan", { plan: t(plan) })}>
                  {t("cta")}
                </ButtonLink>
              )}
            </section>
          );
        })}
      </div>
      <p className="text-center text-small font-semibold text-text-subtle">{t("footnote")}</p>
    </div>
  );
}
