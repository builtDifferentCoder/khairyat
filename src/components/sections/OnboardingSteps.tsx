import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { StepBadge } from "@/components/ui/StepBadge";
import { cn } from "@/lib/cn";

const STEPS = ["plan", "parent", "contacts", "done"] as const;

/** 01 Plan · 02 Your parent · 03 Contacts. Done steps get a check icon (never colour alone). */
export function OnboardingSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  const t = useTranslations("onboarding.steps");
  return (
    <ol aria-label={t("label")} className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {STEPS.map((key, i) => {
        const step = i + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li
            key={key}
            aria-current={active ? "step" : undefined}
            className={cn(
              "flex flex-wrap items-center gap-2 rounded-badge p-3 text-sm",
              active ? "bg-surface-soft font-bold text-text" : "bg-surface text-text",
            )}
          >
            {done && <Check aria-hidden="true" strokeWidth={1.5} className="size-4" />}
            <StepBadge number={step} />
            <span>{t(key)}</span>
            {done && <span className="sr-only">{t("done")}</span>}
          </li>
        );
      })}
    </ol>
  );
}
