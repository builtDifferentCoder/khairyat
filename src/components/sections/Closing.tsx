import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

/** Closing line: left-aligned, on the grid. */
export function Closing() {
  const t = useTranslations("closing");
  return (
    <section aria-labelledby="closing-heading" className="border-t border-border bg-bg">
      <Container className="flex flex-col items-start gap-6 py-16 md:py-28">
        <h2 id="closing-heading" className="max-w-text text-3xl">
          {t("title")}
        </h2>
        <ButtonLink href="#waitlist">{t("cta")}</ButtonLink>
      </Container>
    </section>
  );
}
