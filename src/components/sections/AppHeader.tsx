import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AccountNav } from "@/components/sections/AccountNav";
import { Container } from "@/components/ui/Container";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { Logo } from "@/components/ui/Logo";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

const LINKS = [
  { href: "/dashboard", key: "dashboard" },
  { href: "/dashboard/settings", key: "settings" },
] as const;

/** The signed-in header: logo, Dashboard / Settings, language and theme. No marketing links. */
export async function AppHeader({ current }: { current?: "dashboard" | "settings" }) {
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
      <Container className={cn("flex items-center justify-between gap-2", current ? "min-h-16 py-2" : "h-16")}>
        <Link href={current ? "/dashboard" : "/"} className={cn("no-underline", current && "max-md:mt-3 max-md:self-start")}>
          <Logo className="text-xl md:text-2xl" />
        </Link>
        <nav aria-label={t("nav")} className="flex flex-wrap items-center justify-end gap-1 md:flex-nowrap md:gap-2">
          {current && (
            <ul className="flex items-center gap-4 max-md:order-last max-md:w-full max-md:justify-end md:me-4 md:gap-6">
              {LINKS.map(({ href, key }) => (
                <li key={key}>
                  <Link
                    href={href}
                    aria-current={current === key ? "page" : undefined}
                    className={cn(
                      "text-md font-medium underline-offset-3 hover:text-primary",
                      current === key ? "text-text underline decoration-primary" : "text-text-muted no-underline",
                    )}
                  >
                    {t(key)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <LanguageMenu label={nav("language")} />
          <ThemeMenu
            label={nav("appearance")}
            optionLabels={{ system: nav("themes.system"), light: nav("themes.light"), dark: nav("themes.dark") }}
          />
          {current && (
            <Suspense fallback={<span className="size-control" />}>
              <AccountNav />
            </Suspense>
          )}
        </nav>
      </Container>
    </header>
  );
}
