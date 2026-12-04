import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

const STEPS = ["plan", "parent", "contacts"] as const;

/** 01 Plan · 02 Your parent · 03 Contacts. Done steps get a check icon (never colour alone). */
export function OnboardingSteps({ current }: { current: 1 | 2 | 3 }) {
  const t = useTranslations("onboarding.steps");
  return (
    <ol aria-label={t("label")} className="flex flex-wrap gap-x-8 gap-y-3 border-b border-border pb-4">
      {STEPS.map((key, i) => {
        const step = i + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li
            key={key}
            aria-current={active ? "step" : undefined}
            className={cn(
              "flex items-center gap-2 text-sm",
              active ? "font-semibold text-text" : done ? "text-text" : "text-text-muted",
            )}
          >
            {done && <Check aria-hidden="true" strokeWidth={1.5} className="size-4 text-ok-text" />}
            <span className="font-mono tabular">{`0${step}`}</span>
            <span>{t(key)}</span>
            {done && <span className="sr-only">{t("done")}</span>}
          </li>
        );
      })}
    </ol>
  );
}
