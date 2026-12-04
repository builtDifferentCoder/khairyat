import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { ContactsEditor } from "@/components/sections/ContactsEditor";
import { DeleteAccount } from "@/components/sections/DeleteAccount";
import { ParentForm } from "@/components/sections/ParentForm";
import { SignOutForm } from "@/components/sections/SignOutForm";
import { cn } from "@/lib/cn";
import { Notice } from "@/components/ui/Notice";
import { redirect } from "@/i18n/navigation";
import { getPageSession, visitorCountry } from "@/lib/auth/session";
import { ensureAccount } from "@/lib/dashboard/account";
import { canAddParent, planLimits } from "@/lib/dashboard/limits";
import type { Account } from "@/lib/dashboard/types";
import { PRICES } from "@/lib/pricing";
import { DashboardView } from "../DashboardView";

export async function generateMetadata({ params }: PageProps<"/[locale]/dashboard/settings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "settings" });
  return { title: t("metaTitle"), robots: { index: false } };
}

const mono = (chunks: ReactNode) => <span className="font-mono font-bold tabular">{chunks}</span>;

function SettingsSection({ id, title, children, parent, danger }: { id: string; title: string; children: ReactNode; parent?: boolean; danger?: boolean }) {
  return (
    <section aria-labelledby={id} className={cn("flex flex-col rule-block bg-surface", danger ? "border-alert" : "border-border-strong")}>
      <h2 id={id} className={cn("px-7 pt-5 text-block", parent && "border-b-2 border-border-strong pb-5", danger && "text-alert-text")}>
        {title}
      </h2>
      <div className="px-7 pb-6 pt-4">{children}</div>
    </section>
  );
}

async function SettingsContent({ locale }: { locale: string }) {
  const t = await getTranslations("settings");
  const app = await getTranslations("app");
  const plans = await getTranslations("plans");
  const errors = await getTranslations("formErrors");
  const dashboard = await getTranslations("dashboard");
  const parentForm = await getTranslations("parentForm");
  const session = await getPageSession();
  if (!session) return redirect({ href: "/login", locale });
  const { store, user, now } = session;

  let account: Account;
  try {
    account = await ensureAccount(store, user, await visitorCountry(), now);
  } catch (error) {
    console.error("[settings] Could not load the account:", error);
    return <Notice tone="error">{app("error")}</Notice>;
  }
  const parents = await store.listParents();
  const plan = account.plan ?? "basic";
  const limits = planLimits(account.plan);
  const price = PRICES.monthly[plan][account.currency === "PKR" ? "pkr" : "usd"];

  return (
    <div className="flex flex-col gap-7">
      <h1 className="text-page-mobile md:text-page">{t("title")}</h1>

      <SettingsSection id="settings-plan" title={t("plan.title")}>
        <div className="flex flex-col gap-2">
          <p className="text-text">{t.rich("plan.line", { plan: plans(plan), price, mono })}</p>
          {account.subscription_status === "trialing" && (
            <p className="text-text-muted">
              {dashboard.rich("trial", { date: account.trial_ends_at.slice(0, 10), mono })}
            </p>
          )}
          <p className="text-sm text-text-muted">{t("plan.note")}</p>
        </div>
      </SettingsSection>

      {parents.map((parent) => (
        <SettingsSection key={parent.id} id={`settings-parent-${parent.id}`} title={parent.name} parent>
          <ParentForm parent={parent} submitLabel={parentForm("save")} />
          <div className="mt-7 flex flex-col gap-4 border-t-2 border-border-strong pt-5">
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="text-block">{t("contactsTitle")}</h3>
              <p className="text-sm">{t("contactsLimit", { max: limits.contacts })}</p>
            </div>
            <ContactsEditor
              parentId={parent.id}
              parentName={parent.name}
              contacts={parent.contacts}
              max={limits.contacts}
              addHeading={`add-contact-${parent.id}`}
            />
          </div>
        </SettingsSection>
      ))}

      <SettingsSection id="settings-add-parent" title={t("addParent.title")}>
        {canAddParent(account.plan, parents.length) ? (
          <ParentForm submitLabel={t("addParent.submit")} />
        ) : (
          <p className="text-text-muted">{errors("limitParents", { max: limits.parents })}</p>
        )}
      </SettingsSection>

      <SettingsSection id="settings-account" title={t("account.title")}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p>{t.rich("account.signedInAs", { email: user.email, mono })}</p>
          <SignOutForm outlined />
        </div>
      </SettingsSection>

      <SettingsSection id="settings-delete" title={t("delete.title")} danger>
        <DeleteAccount email={user.email} />
      </SettingsSection>
    </div>
  );
}

export default async function SettingsPage({ params }: PageProps<"/[locale]/dashboard/settings">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <DashboardView>
      <SettingsContent locale={locale} />
    </DashboardView>
  );
}
