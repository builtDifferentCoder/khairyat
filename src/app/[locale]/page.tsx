import { BriefcaseBusiness, Check, Clock3, GraduationCap, Luggage, MoonStar, UsersRound } from "lucide-react";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { NotificationPreview } from "@/components/checkin/NotificationPreview";
import { FoundationHeader } from "@/components/sections/FoundationHeader";
import { SignOutForm } from "@/components/sections/SignOutForm";
import { WebsiteFooter } from "@/components/sections/WebsiteFooter";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { SunIllustration } from "@/components/ui/SunIllustration";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getSession } from "@/lib/auth/session";
import { pageAlternates } from "@/lib/site-url";

export function generateMetadata() {
  return { alternates: pageAlternates(DEFAULT_LOCALE, "/") };
}

const steps = [
  { key: "pick", icon: Clock3, tone: "bg-sun" },
  { key: "tap", icon: Check, tone: "bg-coral" },
  { key: "missed", icon: UsersRound, tone: "bg-ok" },
] as const;

const audiences = [
  { key: "students", icon: GraduationCap },
  { key: "work", icon: BriefcaseBusiness },
  { key: "travellers", icon: Luggage },
  { key: "nightShift", icon: MoonStar },
] as const;

const questions = ["free", "emergency", "away", "alerts", "delete"] as const;

async function GuestSignIn() {
  const [session, t] = await Promise.all([getSession(), getTranslations("foundation")]);
  return session ? null : <Link href="/login" className="inline-flex min-h-control items-center font-semibold">{t("signIn")}</Link>;
}

async function HeroActions() {
  const [session, t] = await Promise.all([getSession(), getTranslations()]);
  if (session) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-text-muted">{t("foundation.signedIn", { email: session.user.email })}</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/today">{t("foundation.openApp")}</ButtonLink>
          <SignOutForm outlined />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap">
      <ButtonLink href="/welcome" className="py-4">{t("foundation.getStarted")}</ButtonLink>
      <ButtonLink href="#how-it-works" variant="secondary" className="py-4">{t("website.hero.details")}</ButtonLink>
    </div>
  );
}

async function Hero() {
  const t = await getTranslations();
  return (
    <section className="py-8 lg:pb-24 lg:pt-12">
      <Container className="flex flex-col items-center gap-6 lg:flex-row lg:gap-12">
        <div className="flex w-full min-w-0 flex-col gap-6 lg:flex-1">
          <h1 className="text-hero-mobile text-balance font-heavy leading-poster tracking-hero lg:text-hero">
            {t.rich("website.hero.headline", {
              accent: (text) => <span className="whitespace-nowrap text-coral-text">{text}</span>,
              phrase: (text) => <span className="whitespace-nowrap">{text}</span>,
            })}
          </h1>
          <p className="max-w-hero-copy text-lg text-text-muted lg:text-xl">{t("website.hero.lead")}</p>
          <Suspense fallback={
            <div className="flex flex-col gap-3 md:flex-row md:flex-wrap">
              <ButtonLink href="/welcome" className="py-4">{t("foundation.getStarted")}</ButtonLink>
              <ButtonLink href="#how-it-works" variant="secondary" className="py-4">{t("website.hero.details")}</ButtonLink>
            </div>
          }>
            <HeroActions />
          </Suspense>
        </div>
        <div className="website-hero-art relative grid w-full max-w-hero-art place-items-center lg:flex-1" aria-hidden="true">
          <SunIllustration className="website-hero-sun absolute" />
          <div className="website-hero-phone relative flex flex-col gap-4 rounded-block bg-bg-warm p-4">
            <Logo className="text-lg" />
            <div>
              <p className="text-sm text-text-muted">{t("checkin.today.greetingMorning", { name: t("website.hero.previewName") })}</p>
              <p className="font-display text-2xl font-heavy">{t("checkin.today.heading")}</p>
            </div>
            <div className="website-phone-sun mx-auto grid aspect-square place-items-center rounded-full bg-sun">
              <span className="website-phone-yep yep-button grid aspect-square content-center place-items-center rounded-full bg-coral font-display font-heavy text-on-bright shadow-ledge">
                <span className="text-xl">{t("checkin.today.yes")}</span>
                <span className="text-xs">{t("checkin.today.stillHere")}</span>
              </span>
            </div>
            <div className="rounded-card bg-surface p-3 text-xs">
              <p className="flex justify-between gap-2"><span>{t("checkin.today.deadline")}</span><strong className="tabular">{t("website.hero.previewTime")}</strong></p>
              <p className="mt-1 text-text-muted">{t("checkin.today.notify", { names: t("website.hero.previewPeople") })}</p>
            </div>
          </div>
          <NotificationPreview inverse className="website-hero-notification absolute shadow-notification" />
        </div>
      </Container>
    </section>
  );
}

async function HowItWorks() {
  const t = await getTranslations("website");
  const timeline = [
    { time: t("timeline.askTime"), text: t("timeline.ask"), tone: "bg-plum-raised" },
    { time: t("timeline.reminderTime"), text: t("timeline.reminder"), tone: "bg-plum-raised" },
    { time: t("timeline.alertTime"), text: t("timeline.alert"), tone: "bg-sun text-on-bright" },
  ];
  return (
    <section id="how-it-works" className="rounded-t-band bg-bg-warm py-12 lg:py-24">
      <Container className="space-y-12 lg:space-y-20">
        <div>
          <h2 className="text-center text-3xl tracking-heading lg:text-4xl">{t("steps.title")}</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3 md:gap-6 lg:mt-12">
            {steps.map(({ key, icon: Icon, tone }) => (
              <li key={key} className="flex flex-col items-start gap-3 rounded-block bg-surface p-6 lg:p-8">
                <div className={`grid size-step place-items-center rounded-badge text-on-bright ${tone}`}>
                  <Icon aria-hidden="true" className="size-7" />
                </div>
                <h3 className="mt-2 text-xl">{t(`steps.${key}.title`)}</h3>
                <p className="text-text-muted">{t(`steps.${key}.body`)}</p>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-center text-3xl tracking-heading lg:text-4xl">{t("people.title")}</h2>
          <p className="mt-3 text-center text-text-muted">{t("people.intro")}</p>
          <ul className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {audiences.map(({ key, icon: Icon }) => (
              <li key={key} className="flex min-w-0 items-center gap-3 rounded-card bg-surface p-4 font-bold">
                <Icon aria-hidden="true" className="size-6 shrink-0 text-coral-text" /> {t(`people.${key}`)}
              </li>
            ))}
          </ul>
        </div>
        <section className="flex flex-col gap-6 rounded-block bg-plum p-5 text-on-plum md:p-8 lg:flex-row lg:gap-12 lg:p-14">
          <div className="flex flex-col gap-4 lg:flex-1">
            <h2 className="text-3xl leading-tight tracking-heading lg:text-feature-title">{t("timeline.title")}</h2>
            <p className="text-lg text-on-plum-muted">{t("timeline.intro")}</p>
          </div>
          <ol className="flex min-w-0 flex-col gap-3 lg:flex-1">
            {timeline.map(({ time, text, tone }) => (
              <li key={time} className={`flex items-center gap-3 rounded-badge p-4 ${tone}`}>
                <span className="min-w-timeline-time shrink-0 font-display text-xl font-heavy tabular">{time}</span>
                <span>{text}</span>
              </li>
            ))}
            <li className="rounded-badge bg-coral p-4 text-on-bright">
              <strong className="block font-display text-lg font-heavy">{t("timeline.reached")}</strong>
              <span>{t("timeline.resolved")}</span>
            </li>
          </ol>
        </section>
      </Container>
    </section>
  );
}

async function FreeAndFaq() {
  const t = await getTranslations("website");
  const donation = process.env.NEXT_PUBLIC_DONATE_URL;
  return (
    <>
      <section id="free" className="py-12 lg:py-24">
        <Container className="flex flex-col items-center gap-4 text-center">
          <SunIllustration className="size-16" />
          <h2 className="text-3xl tracking-heading lg:text-4xl">{t("free.title")}</h2>
          <p className="max-w-hero-copy text-lg text-text-muted">{t("free.body")}</p>
          {donation && URL.canParse(donation) && new URL(donation).protocol === "https:" &&
            <ButtonLink href={donation} variant="brand" className="donate-button">{t("free.donate")}</ButtonLink>}
        </Container>
      </section>
      <section id="faq" className="bg-bg-warm py-12 lg:py-16">
        <Container className="space-y-6">
          <h2 className="text-center text-3xl tracking-heading lg:text-4xl">{t("faq.title")}</h2>
          <div className="mx-auto flex max-w-closing flex-col gap-3">
            {questions.map((key) => (
              <details key={key} className="rounded-card border border-border bg-surface px-4">
                <summary className="min-h-control w-full py-3 font-bold">{t(`faq.${key}.question`)}</summary>
                <p className="pb-4 text-text-muted">{t(`faq.${key}.answer`)}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}

export default async function Home() {
  setRequestLocale(DEFAULT_LOCALE);
  const t = await getTranslations();
  return (
    <>
      <FoundationHeader navigation={
        <nav aria-label={t("website.navigation")} className="order-last flex w-full flex-wrap gap-x-4 md:order-none md:w-auto md:gap-x-6">
          <a href="#how-it-works" className="inline-flex min-h-control items-center font-semibold">{t("website.steps.title")}</a>
          <a href="#free" className="inline-flex min-h-control items-center font-semibold">{t("website.free.nav")}</a>
          <a href="#faq" className="inline-flex min-h-control items-center font-semibold">{t("website.faq.title")}</a>
          <Suspense fallback={null}><GuestSignIn /></Suspense>
        </nav>
      } />
      <main id="main">
        <Hero />
        <HowItWorks />
        <FreeAndFaq />
        <Container className="pt-10 lg:pt-16">
          <section className="flex flex-col items-center gap-6 rounded-block bg-sun px-6 py-12 text-center text-on-bright lg:py-18">
            <h2 className="max-w-closing text-3xl leading-tight tracking-heading lg:text-closing">{t("website.closing.title")}</h2>
            <ButtonLink href="/welcome" variant="inverse" className="py-4">{t("website.closing.button")}</ButtonLink>
          </section>
        </Container>
      </main>
      <WebsiteFooter />
    </>
  );
}
