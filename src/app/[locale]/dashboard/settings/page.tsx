import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { signOut } from "@/app/actions/auth";
import { AppHeader } from "@/components/sections/AppHeader";
import { ContactsEditor } from "@/components/sections/ContactsEditor";
import { DeleteAccount } from "@/components/sections/DeleteAccount";
import { Footer } from "@/components/sections/Footer";
import { ParentForm } from "@/components/sections/ParentForm";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Notice } from "@/components/ui/Notice";
import { redirect } from "@/i18n/navigation";
import { getPageSession, visitorCountry } from "@/lib/auth/session";
import { ensureAccount } from "@/lib/dashboard/account";
import { canAddParent, planLimits } from "@/lib/dashboard/limits";
import type { Account } from "@/lib/dashboard/types";
import { PRICES } from "@/lib/pricing";

export async function generateMetadata({ params }: PageProps<"/[locale]/dashboard/settings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "settings" });
  return { title: t("metaTitle"), robots: { index: false } };
}

const mono = (chunks: ReactNode) => <span className="font-mono tabular">{chunks}</span>;

function SettingsSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6 border-t border-border pt-8 md:pt-12">
      <h2 id={id} className="text-2xl">
        {title}
      </h2>
      {children}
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
    <div className="flex flex-col gap-12">
      <h1 className="text-3xl">{t("title")}</h1>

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
        <SettingsSection key={parent.id} id={`settings-parent-${parent.id}`} title={parent.name}>
          <ParentForm parent={parent} submitLabel={parentForm("save")} />
          <div className="flex flex-col gap-6">
            <h3 className="text-lg tracking-normal">{t("contactsTitle")}</h3>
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
        <p className="text-text">{t.rich("account.signedInAs", { email: user.email, mono })}</p>
        <form action={signOut}>
          <Button type="submit" variant="secondary">
            {t("account.signOut")}
          </Button>
        </form>
      </SettingsSection>

      <SettingsSection id="settings-delete" title={t("delete.title")}>
        <DeleteAccount email={user.email} />
      </SettingsSection>
    </div>
  );
}

export default async function SettingsPage({ params }: PageProps<"/[locale]/dashboard/settings">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const app = await getTranslations("app");

  return (
    <>
      <AppHeader current="settings" />
      <main id="main" className="bg-bg">
        <Container className="py-12 md:py-20">
          <Suspense fallback={<p className="text-text-muted">{app("loading")}</p>}>
            <SettingsContent locale={locale} />
          </Suspense>
        </Container>
      </main>
      <Footer band={false} />
    </>
  );
}
