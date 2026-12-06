"use client";

import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, type ReactNode } from "react";
import { choosePlan } from "@/app/actions/dashboard";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { planLimits } from "@/lib/dashboard/limits";
import type { FormState } from "@/lib/dashboard/form-state";
import { useRefreshOnSave } from "@/lib/dashboard/use-refresh-on-save";
import { PLAN_IDS, PRICES, type Currency, type PlanId } from "@/lib/pricing";

type PlanAction = (state: FormState<"plan">, formData: FormData) => Promise<FormState<"plan">>;

const mono = (chunks: ReactNode) => <span className="font-mono tabular text-text">{chunks}</span>;

/** Onboarding step 1: Basic or Family, drawn like the pricing table. No charge yet. */
export function PlanStep({
  currency,
  initial,
  returnToParent = false,
  action = choosePlan,
}: {
  currency: Currency;
  initial: PlanId | null;
  returnToParent?: boolean;
  action?: PlanAction;
}) {
  const t = useTranslations("onboarding.plan");
  const plans = useTranslations("plans");
  const errors = useTranslations("formErrors");
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  const router = useRouter();
  useRefreshOnSave(state);
  useEffect(() => {
    if (returnToParent && state.status === "saved") router.replace("/dashboard");
  }, [returnToParent, router, state]);

  return (
    <form action={formAction} className="flex flex-col gap-6 rule-block rounded-card border-border bg-surface p-6">
      <h2 className="text-2xl">{t("title")}</h2>
      {state.status === "invalid" && <Notice tone="error">{errors("plan")}</Notice>}
      {state.status === "error" && <Notice tone="error">{errors("save")}</Notice>}
      <fieldset>
        <legend className="sr-only">{t("legend")}</legend>
        {/* 1px gaps over a border-coloured background draw the hairlines between cells. */}
        <div className="grid gap-4 md:grid-cols-2">
          {PLAN_IDS.map((plan) => {
            const limits = planLimits(plan);
            return (
              <label
                key={plan}
                className="flex cursor-pointer gap-4 rule-control rounded-button border-border-strong bg-surface p-6 has-checked:bg-surface-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink has-focus-visible:outline-solid"
              >
                <input
                  type="radio"
                  name="plan"
                  value={plan}
                  defaultChecked={(initial ?? "basic") === plan}
                  className="mt-1 size-4 shrink-0 accent-brand"
                />
                <span className="flex flex-col gap-2">
                  <span className="font-display text-block">{plans(plan)}</span>
                  <span className="text-text-muted">
                    <span className="font-mono text-xl font-medium text-text tabular">{PRICES.monthly[plan][currency]}</span>{" "}
                    {t("perMonth")}
                  </span>
                  <span className="text-sm text-text-muted">{t.rich("parents", { count: limits.parents, mono })}</span>
                  <span className="text-sm text-text-muted">{t.rich("contacts", { count: limits.contacts, mono })}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <p className="text-sm text-text-muted">{t("trial")}</p>
      <Button type="submit" className="self-start" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
