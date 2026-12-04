import { useTranslations } from "next-intl";
import { AjrakBand } from "@/components/ui/AjrakBand";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { Link } from "@/i18n/navigation";

export function NotFoundView() {
  const t = useTranslations("notFound");
  return (
    <div className="flex min-h-dvh flex-col bg-brand text-text-on-color">
      <header className="bg-ink">
        <Container className="py-4"><Link href="/"><Logo /></Link></Container>
      </header>
      <main id="main" className="flex-1">
        <Container className="flex flex-col items-start gap-6 py-16 md:py-20">
          <p className="font-mono text-block font-bold">{"404"}</p>
          <h1 className="text-hero-mobile leading-poster md:text-error-poster">{t("title")}</h1>
          <p className="max-w-text text-xl">{t("body")}</p>
          <ButtonLink href="/" className="px-8 py-4">{t("cta")}</ButtonLink>
        </Container>
      </main>
      <AjrakBand height="error" />
    </div>
  );
}
