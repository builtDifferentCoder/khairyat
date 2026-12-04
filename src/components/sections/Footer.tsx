import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { Link } from "@/i18n/navigation";
import { CONTACT_EMAIL } from "@/lib/site";
import { AjrakBand } from "@/components/ui/AjrakBand";

/** `band` adds the Ajrak band above the footer: once, on public pages only (DESIGN.md). */
export async function Footer({ band = true, showPreferences = true, app = false }: { band?: boolean; showPreferences?: boolean; app?: boolean }) {
  const appCopy = await getTranslations("app");
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");

  return (
    <footer className="bg-ink text-text-on-color">
      {band && <AjrakBand />}
      <div className="border-t border-border">
        <Container className="flex flex-col gap-6 py-12 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <ul className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <li>
                <Link href="/privacy" className="hover:underline">
                  {t("privacy")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:underline">
                  {t("terms")}
                </Link>
              </li>
              <li>
                <a href={`mailto:${CONTACT_EMAIL}`} className="hover:underline">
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
          <p>{app ? appCopy("emergency") : t("notEmergency")}{" "}{t("copyright")}</p>
        </Container>
      </div>
    </footer>
  );
}
