import { useTranslations } from "next-intl";
import { Accordion } from "@/components/ui/Accordion";
import { Section } from "./Section";

const ITEMS = ["smartphone", "languages", "emergency", "forgets", "siblings", "data", "cancel"] as const;

/** 05 — hairline accordion, no boxes. */
export function Faq() {
  const t = useTranslations("faq");
  return (
    <Section id="faq" number="05" label={t("label")}>
      <Accordion
        className="max-w-text lg:max-w-none lg:w-7/12"
        items={ITEMS.map((id) => ({ id, question: t(`items.${id}.q`), answer: t(`items.${id}.a`) }))}
      />
    </Section>
  );
}
