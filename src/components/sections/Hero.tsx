import { useTranslations } from "next-intl";
import { AjrakBand } from "@/components/ui/AjrakBand";
import { ButtonLink } from "@/components/ui/Button";
import { TodayTimeline } from "./TodayTimeline";

export function Hero() {
  const t = useTranslations("hero");
  return (
    <section aria-labelledby="hero-heading" className="grid bg-brand text-text-on-color md:grid-cols-5">
      <div className="flex flex-col items-start gap-6 px-6 py-16 md:col-span-3 lg:gap-8 lg:px-14 lg:pb-18 lg:pt-22">
        <h1 id="hero-heading" className="text-hero-mobile leading-poster md:text-4xl lg:text-hero">
          {t("title")}
        </h1>
        <p className="max-w-hero-copy text-lg lg:text-xl">{t("lead")}</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="#waitlist" className="px-7 py-4">{t("cta")}</ButtonLink>
          <ButtonLink href="#how-it-works" variant="secondary" className="border-current px-7 py-4 text-text-on-color hover:bg-ink">
            {t("secondary")}
          </ButtonLink>
        </div>
        <p className="text-sm">{t("small")}</p>
      </div>
      <div className="flex flex-col bg-indigo md:col-span-2">
        <AjrakBand variant="indigo" height="hero" />
        <TodayTimeline />
      </div>
    </section>
  );
}
