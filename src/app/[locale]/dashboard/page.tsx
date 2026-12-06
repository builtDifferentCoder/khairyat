import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Onboarding } from "@/components/sections/Onboarding";
import { ParentBlock } from "@/components/sections/ParentBlock";
import { Container } from "@/components/ui/Container";
import { Notice } from "@/components/ui/Notice";
import { redirect } from "@/i18n/navigation";
import { getPageSession, visitorCountry } from "@/lib/auth/session";
import { ensureAccount } from "@/lib/dashboard/account";
import type { Account } from "@/lib/dashboard/types";
import { warnIfMetaDisabled, whatsappLive } from "@/lib/whatsapp/config";
import { DashboardView } from "./DashboardView";

export async function generateMetadata({ params }: PageProps<"/[locale]/dashboard">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard" });
  return { title: t("metaTitle"), robots: { index: false } };
}

const DAY = 24 * 60 * 60 * 1000;
const mono = (chunks: ReactNode) => <span className="font-mono font-bold tabular">{chunks}</span>;

async function DashboardContent({ locale, searchParams }: {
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
  if (!account.plan) return <Container className="py-8 md:py-12"><Onboarding step={1} account={account} /></Container>;
  const [parents, { setup }] = await Promise.all([store.listParents(), searchParams]);
  const first = parents[0];
  const step = !first ? (setup === "plan" ? 1 : 2) : first.contacts.length === 0 || setup === "contacts" ? 3 : setup === "done" ? 4 : null;
  if (step) return <Container className="py-8 md:py-12"><Onboarding step={step} account={account} parent={first} /></Container>;

  const ids = parents.map((p) => p.id);
  const since = new Date(now.getTime() - 8 * DAY).toISOString();
  const [checkins, alerts] = await Promise.all([store.checkinsSince(ids, since), store.recentAlerts(ids, 10)]);
  warnIfMetaDisabled();

  return (
    <>
      {account.subscription_status === "trialing" && (
        <div className="rounded-b-band bg-warn-soft py-3 text-sm text-warn-text">
          <Container>{t.rich("trial", { date: account.trial_ends_at.slice(0, 10), mono })}</Container>
        </div>
      )}
      <Container className="flex flex-col gap-8 py-8 md:pb-20 md:pt-12">
        <h1 className="text-page-mobile md:text-page">{t("title")}</h1>
      {parents.map((parent) => (
        <ParentBlock
          key={parent.id}
          parent={parent}
          checkins={checkins.filter((c) => c.parent_id === parent.id)}
          alerts={alerts.filter((a) => a.parent_id === parent.id).slice(0, 5)}
          now={now}
        />
      ))}
        {!whatsappLive() && (
          <div className="rule-control rounded-card border-border bg-surface p-5">
            <strong>{t("notLive.title")}</strong>{" "}{t("notLive.body")}
          </div>
        )}
      </Container>
    </>
  );
}

export default async function DashboardPage({ params, searchParams }: PageProps<"/[locale]/dashboard">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <DashboardView contained={false}>
      <DashboardContent locale={locale} searchParams={searchParams} />
    </DashboardView>
  );
}
