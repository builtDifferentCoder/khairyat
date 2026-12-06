import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

export function Closing() {
  const t = useTranslations("closing");
  return (
    <section aria-labelledby="closing-heading">
      <Container>
        <div className="flex flex-col items-center gap-space-30px rounded-block bg-sun px-6 py-16 text-center text-on-bright md:px-10 md:py-18">
          <h2 id="closing-heading" className="max-w-closing text-3xl tracking-heading md:text-closing">
            {t.rich("title", { mono: (text) => <span className="font-mono">{text}</span> })}
          </h2>
          <ButtonLink href="#waitlist" variant="inverse" className="px-8 py-space-18px text-lg">{t("cta")}</ButtonLink>
        </div>
      </Container>
    </section>
  );
}
