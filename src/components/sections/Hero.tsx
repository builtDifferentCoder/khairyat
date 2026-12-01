import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { TodayTimeline } from "./TodayTimeline";

/** Left-anchored hero (columns 1–7), with the Today timeline as the full-width visual. No phone mockup. */
export function Hero() {
  const t = useTranslations("hero");
  return (
    <section aria-labelledby="hero-heading" className="bg-bg">
      <Container className="flex flex-col gap-12 pt-12 pb-16 md:gap-16 md:pt-20 md:pb-28">
        <div className="grid lg:grid-cols-12">
          <div className="flex flex-col items-start gap-6 lg:col-span-7">
            <h1 id="hero-heading" className="text-3xl md:text-4xl">
              {t("title")}
            </h1>
            <p className="max-w-text text-lg text-text-muted md:text-xl">{t("lead")}</p>
            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink href="#waitlist">{t("cta")}</ButtonLink>
              <ButtonLink href="#how-it-works" variant="secondary">
                {t("secondary")}
              </ButtonLink>
            </div>
            <p className="text-sm text-text-muted">{t("small")}</p>
          </div>
        </div>
        <TodayTimeline />
      </Container>
    </section>
  );
}
