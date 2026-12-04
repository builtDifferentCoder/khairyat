"use client";

import { Check, Minus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/lib/cn";
import { CURRENCY_OPTIONS, FEATURES, PLAN_IDS, PRICES, type Currency, type FeatureValue } from "@/lib/pricing";

/** The family column is marked by a 2px primary top border, not a "Most popular" pill. */
const familyTop = "border-t-2 border-t-primary";

function FeatureCell({ value }: { value: FeatureValue }) {
  const t = useTranslations("pricing");
  if (typeof value === "number") return <span className="font-mono tabular">{value}</span>;
  if (value === "no")
    return (
      <>
        <Minus aria-hidden="true" strokeWidth={1.5} className="size-5 text-text-muted" />
        <span className="sr-only">{t("notIncluded")}</span>
      </>
    );
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      <Check aria-hidden="true" strokeWidth={1.5} className="size-5 text-ok-text" />
      <span className="sr-only">{t("included")}</span>
      {value === "soon" && <span className="text-sm text-text-muted">{t("comingSoon")}</span>}
    </span>
  );
}

/** 04 — PKR/USD segmented control above a two-column comparison table. Switching never reloads. */
export function PricingTable({ initialCurrency, showWaitlist = true }: { initialCurrency: Currency; showWaitlist?: boolean }) {
  const t = useTranslations("pricing");
  const [currency, setCurrency] = useState<Currency>(initialCurrency);
  const helperId = useId();

  const base = "border-b border-border py-4 text-start align-middle";
  const cell = cn(base, "px-3 md:px-6");
  const rowHead = cn(base, "pe-3 font-normal text-text-muted");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-start gap-3">
        <SegmentedControl
          label={t("currency")}
          options={CURRENCY_OPTIONS}
          value={currency}
          onChange={setCurrency}
          describedBy={helperId}
        />
        <p id={helperId} className="text-sm text-text-muted">
          {t("helper")}
        </p>
      </div>

      <table className="w-full border-collapse text-md lg:w-3/4">
        <thead>
          <tr>
            <th scope="col" className={cn(base, "pe-3")}>
              <span className="sr-only">{t("plan")}</span>
            </th>
            {PLAN_IDS.map((plan) => (
              <th
                key={plan}
                scope="col"
                className={cn(cell, "text-xl font-bold text-text", plan === "family" && familyTop)}
              >
                {t(plan)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody aria-live="polite">
          {(["monthly", "yearly"] as const).map((period) => (
            <tr key={period}>
              <th scope="row" className={rowHead}>
                {t(`rows.${period}`)}
              </th>
              {PLAN_IDS.map((plan) => (
                <td
                  key={plan}
                  className={cn(cell, "font-mono text-lg font-medium text-text tabular")}
                  data-testid={`${plan}-${period}`}
                >
                  {PRICES[period][plan][currency]}
                </td>
              ))}
            </tr>
          ))}
          {FEATURES.map(({ key, values }) => (
            <tr key={key}>
              <th scope="row" className={rowHead}>
                {t(`rows.${key}`)}
              </th>
              {PLAN_IDS.map((plan) => (
                <td key={plan} className={cn(cell, "text-text")}>
                  <FeatureCell value={values[plan]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {showWaitlist && (
          <tfoot>
            <tr>
              <td className="py-6" />
              {PLAN_IDS.map((plan) => (
                <td key={plan} className="px-3 py-6 md:px-6">
                  <ButtonLink
                    href="#waitlist"
                    variant={plan === "family" ? "primary" : "secondary"}
                    aria-label={t("ctaPlan", { plan: t(plan) })}
                    className="h-auto min-h-control w-full px-3 py-2 text-center text-sm leading-tight md:w-auto md:px-5 md:text-md"
                  >
                    {t("cta")}
                  </ButtonLink>
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>

      <p className="max-w-text text-text-muted">{t("footnote")}</p>
    </div>
  );
}
