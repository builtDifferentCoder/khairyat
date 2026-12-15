import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { NotificationPreview } from "@/components/checkin/NotificationPreview";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { SunIllustration } from "@/components/ui/SunIllustration";
import { Link } from "@/i18n/navigation";

export default async function WelcomePage() {
  setRequestLocale(DEFAULT_LOCALE);
  const t = await getTranslations("checkin");
  return (
    <main aria-labelledby="welcome-title" className="mx-auto flex min-h-dvh max-w-app flex-col gap-4 px-6 pb-8 pt-6">
      <Link href="/" className="inline-flex min-h-control self-start items-center"><Logo className="text-xl" /></Link>
      <div className="welcome-illustration relative mx-auto grid w-full place-items-center" aria-hidden="true">
        <SunIllustration className="welcome-sun" />
        <NotificationPreview className="welcome-notification absolute shadow-notification" />
        <span className="welcome-response absolute rounded-control bg-coral px-4 py-2 text-sm font-bold text-on-bright">
          {t("push.action")}
        </span>
      </div>
      <h1 id="welcome-title" className="text-app-welcome text-balance tracking-heading">
        {t.rich("welcome.title", { phrase: (text) => <span className="whitespace-nowrap">{text}</span> })}
      </h1>
      <p className="text-app text-text-muted">{t("welcome.body")}</p>
      <div className="mt-auto flex flex-col gap-3 pt-3 md:mt-4">
        <ButtonLink href="/signup" className="py-4">{t("welcome.start")}</ButtonLink>
        <ButtonLink href="/login" variant="secondary" className="py-4">{t("welcome.signIn")}</ButtonLink>
      </div>
    </main>
  );
}
