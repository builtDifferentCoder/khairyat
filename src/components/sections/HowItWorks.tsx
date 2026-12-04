import { useTranslations } from "next-intl";
import { ChatPreview } from "./ChatPreview";
import { Section } from "./Section";

const STEPS = ["add", "tap", "tick"] as const;

export function HowItWorks() {
  const t = useTranslations("how");
  return (
    <Section id="how-it-works" title={t("label")}>
      <div className="grid gap-8 md:grid-cols-2">
        <ol className="flex flex-col divide-y-2 divide-border-strong">
          {STEPS.map((step, i) => (
            <li key={step} className="flex gap-4 py-5 first:pt-0">
              <span className="grid size-12 shrink-0 place-items-center bg-brand font-mono text-xl font-bold text-text-on-color" aria-hidden="true">
                {i + 1}
              </span>
              <div className="flex max-w-text flex-col gap-2">
                <h3 className="text-block">{t(`steps.${step}.title`)}</h3>
                <p className="text-text-muted">{t(`steps.${step}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
        <ChatPreview />
      </div>
    </Section>
  );
}
