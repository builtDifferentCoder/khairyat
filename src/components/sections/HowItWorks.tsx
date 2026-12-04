import { useTranslations } from "next-intl";
import { ChatPreview } from "./ChatPreview";
import { Section } from "./Section";

const STEPS = ["add", "tap", "tick"] as const;

/** 01 — numbered steps (columns 1–7) with the chat preview beside them (columns 8–12). */
export function HowItWorks() {
  const t = useTranslations("how");
  return (
    <Section id="how-it-works" number="01" label={t("label")}>
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-6">
        <ol className="flex flex-col lg:col-span-6">
          {STEPS.map((step, i) => (
            <li key={step} className="flex gap-6 border-b border-border py-6 first:pt-0 last:border-b-0">
              <span className="w-8 shrink-0 font-mono text-lg text-action-text tabular" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="flex max-w-text flex-col gap-2">
                <h3 className="text-2xl">{t(`steps.${step}.title`)}</h3>
                <p className="text-text-muted">{t(`steps.${step}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="lg:col-span-5 lg:col-start-8">
          <ChatPreview />
        </div>
      </div>
    </Section>
  );
}
