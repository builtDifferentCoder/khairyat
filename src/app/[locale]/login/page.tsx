import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AppHeader } from "@/components/sections/AppHeader";
import { Footer } from "@/components/sections/Footer";
import { LoginForm, LoginNotices } from "@/components/sections/LoginForm";
import { Container } from "@/components/ui/Container";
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
  const t = await getTranslations("login");

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader />
      <main id="main" className="flex flex-1 items-center bg-bg">
        <Container className="py-12 md:py-20">
          <div className="mx-auto flex max-w-text flex-col gap-8">
            <div className="flex flex-col gap-4">
              <h1 className="text-3xl">{t("title")}</h1>
              <p className="text-text-muted">{t("lead")}</p>
            </div>
            <Suspense fallback={null}>
              <NoticesFromUrl searchParams={searchParams} />
            </Suspense>
            <LoginForm />
          </div>
        </Container>
      </main>
      <Footer band={false} />
    </div>
  );
}
