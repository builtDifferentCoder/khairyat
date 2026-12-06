import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { ChatPreview } from "@/components/ui/ChatPreview";
import { Logo } from "@/components/ui/Logo";
import { Link } from "@/i18n/navigation";
import { Footer } from "@/components/sections/Footer";
import { LoginForm, LoginNotices } from "@/components/sections/LoginForm";
import { LOGIN_ERRORS } from "@/lib/auth/redirects";
import { pageAlternates } from "@/lib/site-url";

export async function generateMetadata({ params }: PageProps<"/[locale]/login">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "login" });
  return { title: t("metaTitle"), alternates: pageAlternates(locale, "/login"), robots: { index: false } };
}

/** Reads ?error= and ?status= per request. The form itself stays in the static shell, so nothing typed is lost. */
async function NoticesFromUrl({ searchParams }: { searchParams: PageProps<"/[locale]/login">["searchParams"] }) {
  const { error, status } = await searchParams;
  const urlError = LOGIN_ERRORS.find((e) => e === error) ?? null;
  return <LoginNotices urlError={urlError} deleted={status === "deleted"} />;
}

export default async function LoginPage({ params, searchParams }: PageProps<"/[locale]/login">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const poster = await getTranslations("closing");
  const nav = await getTranslations("nav");

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-surface focus:p-3">
        {nav("skip")}
      </a>
      <div className="grid flex-1 md:grid-cols-2">
        <aside className="flex flex-col justify-center rounded-b-band bg-bg-warm p-6 lg:p-12">
          <div className="flex flex-col gap-6">
            <Link href="/" className="self-start"><Logo /></Link>
            <p className="max-w-hero-copy font-display text-3xl font-heavy leading-tight lg:text-login-poster">
              {poster.rich("title", { mono: (text) => <span className="font-mono">{text}</span> })}
            </p>
          </div>
          <ChatPreview decorative className="mt-6 hidden lg:block" />
        </aside>
        <main id="main" className="grid place-items-center px-6 py-16 lg:px-8">
          <div className="w-full max-w-login-form rounded-card bg-surface">
            <LoginForm notices={
              <Suspense fallback={null}>
                <NoticesFromUrl searchParams={searchParams} />
              </Suspense>
            } />
          </div>
        </main>
      </div>
      <Footer app />
    </div>
  );
}
