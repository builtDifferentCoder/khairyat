import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

/** Closing line: left-aligned, on the grid. */
export function Closing() {
  const t = useTranslations("closing");
  return (
    <section aria-labelledby="closing-heading" className="bg-brand text-text-on-color">
      <Container className="flex flex-col items-center gap-10 py-16 text-center md:py-24">
        <h2 id="closing-heading" className="max-w-closing text-3xl md:text-closing">
          {t.rich("title", { mono: (text) => <span className="font-mono">{text}</span> })}
        </h2>
        <ButtonLink href="#waitlist" className="px-8 py-4">{t("cta")}</ButtonLink>
      </Container>
    </section>
  );
}
