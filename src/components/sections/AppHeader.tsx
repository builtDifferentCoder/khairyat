import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { Logo } from "@/components/ui/Logo";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { Link } from "@/i18n/navigation";

export async function AppHeader() {
  const t = await getTranslations("app");
  const nav = await getTranslations("nav");
  return (
    <header className="border-b border-border bg-bg">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-20 focus:rounded-sm focus:bg-surface focus:p-3"
      >
        {nav("skip")}
      </a>
      <Container className="flex h-16 items-center justify-between gap-2">
        <Link href="/" className="no-underline">
          <Logo className="text-xl md:text-2xl" />
        </Link>
        <nav aria-label={t("nav")} className="flex items-center gap-1 md:gap-2">
          <LanguageMenu label={nav("language")} />
          <ThemeMenu
            label={nav("appearance")}
            optionLabels={{ system: nav("themes.system"), light: nav("themes.light"), dark: nav("themes.dark") }}
          />
        </nav>
      </Container>
    </header>
  );
}
