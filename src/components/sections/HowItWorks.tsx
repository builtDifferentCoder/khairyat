import { useTranslations } from "next-intl";
import { StepBadge } from "@/components/ui/StepBadge";
import { Section } from "./Section";

const STEPS = ["add", "tap", "tick"] as const;

export function HowItWorks() {
  const t = useTranslations("how");
  return (
    <Section id="how-it-works" title={t("label")} band headingClassName="mb-12 text-center">
      <ol className="grid gap-6 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step} className="rounded-card bg-surface p-space-34px">
            <StepBadge number={index + 1} />
            <h3 className="mb-2 mt-hero-small-gap text-block font-extrabold">{t(`steps.${step}.title`)}</h3>
            <p className="text-app text-text-muted">{t(`steps.${step}.body`)}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
