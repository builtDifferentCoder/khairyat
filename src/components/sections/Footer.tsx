import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { Logo } from "@/components/ui/Logo";
import { textLinkClasses } from "@/components/ui/TextLink";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { Link } from "@/i18n/navigation";
import { CONTACT_EMAIL } from "@/lib/site";
import { AjrakBand } from "@/components/ui/AjrakBand";

/** `band` adds the Ajrak band above the footer: once, on public pages only (DESIGN.md). */
export async function Footer({ band = true, showPreferences = true }: { band?: boolean; showPreferences?: boolean }) {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");

  return (
    <footer className="bg-bg">
      {band && <AjrakBand />}
      <div className="border-t border-border">
        <Container className="flex flex-col gap-6 py-12 text-sm text-text-muted">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <ul className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <li>
                <Logo className="text-lg" />
              </li>
              <li>
                <Link href="/privacy" className={textLinkClasses}>
                  {t("privacy")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className={textLinkClasses}>
                  {t("terms")}
                </Link>
              </li>
              <li>
                <a href={`mailto:${CONTACT_EMAIL}`} className={textLinkClasses}>
                  {CONTACT_EMAIL}
                </a>
              </li>
            </ul>
            {showPreferences && (
              <div className="flex items-center gap-2">
                <LanguageMenu label={nav("language")} placement="up" />
                <ThemeMenu
                  label={nav("appearance")}
                  placement="up"
                  optionLabels={{
                    system: nav("themes.system"),
                    light: nav("themes.light"),
                    dark: nav("themes.dark"),
                  }}
                />
              </div>
            )}
          </div>
          <p className="font-medium text-text">{t("notEmergency")}</p>
          <p>{t("copyright")}</p>
        </Container>
      </div>
    </footer>
  );
}
