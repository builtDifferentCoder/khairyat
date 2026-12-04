import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

const STEPS = ["plan", "parent", "contacts", "done"] as const;

/** 01 Plan · 02 Your parent · 03 Contacts. Done steps get a check icon (never colour alone). */
export function OnboardingSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  const t = useTranslations("onboarding.steps");
  return (
    <ol aria-label={t("label")} className="grid grid-cols-2 rule-grid border-border-strong bg-surface md:grid-cols-4">
      {STEPS.map((key, i) => {
        const step = i + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li
            key={key}
            aria-current={active ? "step" : undefined}
            className={cn(
              "flex items-center gap-2 border-e-2 border-b-2 border-border-strong p-4 text-sm last:border-e-0 md:border-b-0",
              active ? "bg-brand font-bold text-text-on-color" : done ? "bg-ink text-text-on-color" : "text-text",
            )}
          >
            {done && <Check aria-hidden="true" strokeWidth={1.5} className="size-4" />}
            <span className="font-mono tabular">{step}</span>
            <span>{t(key)}</span>
            {done && <span className="sr-only">{t("done")}</span>}
          </li>
        );
      })}
    </ol>
  );
}
