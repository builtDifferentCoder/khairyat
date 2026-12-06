import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/Button";
import { ChatPreview } from "@/components/ui/ChatPreview";
import { Container } from "@/components/ui/Container";

export function Hero() {
  const t = useTranslations("hero");
  return (
    <section aria-labelledby="hero-heading">
      <Container className="hero-layout grid items-center gap-12 pb-16 pt-12 lg:pb-24">
        <div className="min-w-0">
          <h1 id="hero-heading" className="text-hero-mobile leading-poster tracking-hero lg:text-hero">
            {t.rich("heading", { accent: (word) => <span className="text-coral-text">{word}</span> })}
          </h1>
          <p className="mt-hero-text-gap max-w-hero-copy text-md text-text-muted lg:text-xl">{t("lead")}</p>
          <div className="mt-hero-cta-gap flex flex-wrap gap-3">
            <ButtonLink href="#waitlist" className="px-space-30px py-space-18px text-lg!">{t("cta")}</ButtonLink>
            <ButtonLink href="#how-it-works" variant="secondary" className="px-7 py-space-18px text-lg!">{t("secondary")}</ButtonLink>
          </div>
          <p className="mt-hero-small-gap text-small font-semibold text-text-subtle">{t("small")}</p>
        </div>
        <ChatPreview className="lg:max-w-none" />
      </Container>
    </section>
  );
}
