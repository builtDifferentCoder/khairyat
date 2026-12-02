import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { AppHeader } from "@/components/sections/AppHeader";
import { Footer } from "@/components/sections/Footer";
import { Onboarding } from "@/components/sections/Onboarding";
import { ParentBlock } from "@/components/sections/ParentBlock";
import { Container } from "@/components/ui/Container";
import { Notice } from "@/components/ui/Notice";
import { redirect } from "@/i18n/navigation";
import { getPageSession, visitorCountry } from "@/lib/auth/session";
import { ensureAccount } from "@/lib/dashboard/account";
import type { Account } from "@/lib/dashboard/types";
import { whatsappLive } from "@/lib/whatsapp";

export async function generateMetadata({ params }: PageProps<"/[locale]/dashboard">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard" });
  return { title: t("metaTitle"), robots: { index: false } };
}

const DAY = 24 * 60 * 60 * 1000;
const mono = (chunks: ReactNode) => <span className="font-mono tabular">{chunks}</span>;

async function DashboardContent({
  locale,
  searchParams,
}: {
  locale: string;
  searchParams: PageProps<"/[locale]/dashboard">["searchParams"];
}) {
  const t = await getTranslations("dashboard");
  const app = await getTranslations("app");
  const session = await getPageSession();
  if (!session) return redirect({ href: "/login", locale });
  const { store, user, now } = session;

  let account: Account;
  try {
    account = await ensureAccount(store, user, await visitorCountry(), now);
  } catch (error) {
    console.error("[dashboard] Could not load the account:", error);
    return <Notice tone="error">{app("error")}</Notice>;
  }
  const parents = await store.listParents();
  const { setup } = await searchParams;
  const first = parents[0];
  const step = !account.plan ? 1 : !first ? 2 : first.contacts.length === 0 || setup === "contacts" ? 3 : null;
  if (step) return <Onboarding step={step} account={account} parent={first} />;

  const ids = parents.map((p) => p.id);
  const since = new Date(now.getTime() - 8 * DAY).toISOString();
  const [checkins, alerts] = await Promise.all([store.checkinsSince(ids, since), store.recentAlerts(ids, 10)]);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl">{t("title")}</h1>
        {account.subscription_status === "trialing" && (
          <p className="text-text-muted">{t.rich("trial", { date: account.trial_ends_at.slice(0, 10), mono })}</p>
        )}
      </div>
      {!whatsappLive() && (
        <Notice tone="info" className="max-w-text">
          <strong className="font-semibold">{t("notLive.title")}</strong>
          <span className="text-text-muted">{t("notLive.body")}</span>
        </Notice>
      )}
      {parents.map((parent) => (
        <ParentBlock
          key={parent.id}
          parent={parent}
          checkins={checkins.filter((c) => c.parent_id === parent.id)}
          alerts={alerts.filter((a) => a.parent_id === parent.id).slice(0, 5)}
          now={now}
        />
      ))}
    </div>
  );
}

export default async function DashboardPage({ params, searchParams }: PageProps<"/[locale]/dashboard">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const app = await getTranslations("app");

  return (
    <>
      <AppHeader current="dashboard" />
      <main id="main" className="bg-bg">
        <Container className="py-12 md:py-20">
          <Suspense fallback={<p className="text-text-muted">{app("loading")}</p>}>
            <DashboardContent locale={locale} searchParams={searchParams} />
          </Suspense>
        </Container>
      </main>
      <Footer band={false} />
    </>
  );
}
