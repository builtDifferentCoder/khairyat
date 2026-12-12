import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { TextLink } from "@/components/ui/TextLink";
import { CONTACT_EMAIL } from "@/lib/site";

export async function WebsiteFooter() {
  const t = await getTranslations();
  return (
    <footer>
      <Container className="flex flex-wrap items-start justify-between gap-4 py-8 text-sm">
        <p className="max-w-hero-copy text-text-subtle">{t("foundation.safety")}</p>
        <nav aria-label={t("website.footer.label")} className="flex flex-wrap gap-x-4">
          <TextLink href="/privacy">{t("website.footer.privacy")}</TextLink>
          <TextLink href="/terms">{t("website.footer.terms")}</TextLink>
          <TextLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink>
        </nav>
      </Container>
    </footer>
  );
}
