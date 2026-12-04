import { useTranslations } from "next-intl";
import { Accordion } from "@/components/ui/Accordion";
import { Section } from "./Section";

const ITEMS = ["smartphone", "emergency", "languages", "forgets", "siblings", "data", "cancel"] as const;

export function Faq() {
  const t = useTranslations("faq");
  return (
    <Section id="faq" title={t("label")}>
      <Accordion
        className="rule-grid border-border-strong"
        defaultOpen={["smartphone", "emergency"]}
        items={ITEMS.map((id) => ({ id, question: t(`items.${id}.q`), answer: t(`items.${id}.a`) }))}
      />
    </Section>
  );
}
