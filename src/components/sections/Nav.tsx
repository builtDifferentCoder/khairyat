import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AccountNav, SignInLink } from "@/components/sections/AccountNav";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { Logo } from "@/components/ui/Logo";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { Link } from "@/i18n/navigation";

const LINKS = [
  { hash: "#how-it-works", key: "how" },
  { hash: "#pricing", key: "pricing" },
  { hash: "#faq", key: "faq" },
] as const;

/** `onHome` keeps links as in-page anchors; on other pages they point back to the home sections. */
export async function Nav({ onHome = false }: { onHome?: boolean }) {
  const t = await getTranslations("nav");
  const href = (hash: string) => (onHome ? hash : `/${hash}`);

  return (
    <header className="border-b border-border bg-bg">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-20 focus:rounded-sm focus:bg-surface focus:p-3"
      >
        {t("skip")}
      </a>
      <Container className="flex min-h-16 items-center justify-between gap-2">
        <Link href="/" className="no-underline">
          <Logo className="text-xl md:text-2xl" />
        </Link>
        <nav aria-label={t("main")} className="flex min-w-0 items-center gap-1 md:gap-2">
          <ul className={onHome ? "me-4 hidden items-center gap-6 lg:flex" : "me-4 hidden items-center gap-6 md:flex"}>
            {LINKS.map(({ hash, key }) => (
              <li key={key}>
                <a href={href(hash)} className="text-md font-medium text-text hover:text-primary">
                  {t(key)}
                </a>
              </li>
            ))}
          </ul>
          <LanguageMenu label={t("language")} />
          <ThemeMenu
            label={t("appearance")}
            optionLabels={{ system: t("themes.system"), light: t("themes.light"), dark: t("themes.dark") }}
          />
          {/* Phones: the hero button sits right below, and longer languages would not fit. */}
          <div className="ms-1 hidden md:block">
            <ButtonLink href={href("#waitlist")} className="whitespace-nowrap">
              {t("cta")}
            </ButtonLink>
          </div>
          {onHome && (
            <Suspense fallback={<SignInLink label={t("signIn")} />}>
              <AccountNav signInLabel={t("signIn")} />
            </Suspense>
          )}
        </nav>
      </Container>
    </header>
  );
}
