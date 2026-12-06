import { useTranslations } from "next-intl";
import { ChatPreview } from "@/components/ui/ChatPreview";
import { ButtonLink } from "@/components/ui/Button";
import { planLimits } from "@/lib/dashboard/limits";
import type { Account, ParentWithContacts } from "@/lib/dashboard/types";
import { ContactsEditor } from "./ContactsEditor";
import { OnboardingSteps } from "./OnboardingSteps";
import { ParentForm } from "./ParentForm";
import { PlanStep } from "./PlanStep";

/** Shown on /dashboard until the first parent has a contact (DESIGN.md Dashboard, Onboarding). */
export function Onboarding({
  step,
  account,
  parent,
}: {
  step: 1 | 2 | 3 | 4;
  account: Account;
  parent?: ParentWithContacts;
}) {
  const t = useTranslations("onboarding");
  const plans = useTranslations("plans");
  return (
    <div className="flex flex-col gap-10">
      <div className="flex max-w-text flex-col gap-4">
        <h1 className="text-page-mobile md:text-4xl">{t("title")}</h1>
        <p className="text-text-muted">{t("lead")}</p>
      </div>
      <OnboardingSteps current={step} />
      {step === 1 && <PlanStep currency={account.currency === "PKR" ? "pkr" : "usd"} initial={account.plan} returnToParent={Boolean(account.plan)} />}
      {step === 2 && (
        <div className="grid gap-6 md:grid-cols-5">
          <section className="flex min-w-0 flex-col gap-6 rule-block rounded-card border-border bg-surface p-6 md:col-span-3">
            <h2 className="text-3xl">{t("parent.title")}</h2>
            <ParentForm submitLabel={t("parent.submit")} backLabel={t("back")} />
          </section>
          <aside className="flex flex-col gap-4 md:col-span-2">
            <h2 className="rounded-badge bg-surface-soft p-4 text-block text-text">
              {t.rich("preview", { time: "09:00", mono: (text) => <span className="font-mono">{text}</span> })}
            </h2>
            <ChatPreview />
            <p className="rounded-badge bg-warn-soft p-4 text-sm text-warn-text">{t("trial", { plan: plans(account.plan ?? "basic") })}</p>
          </aside>
        </div>
      )}
      {step === 3 && parent && (
        <div className="flex max-w-text flex-col gap-6 rule-block rounded-card border-border bg-surface p-6">
          <h2 className="text-2xl">{t("contacts.title")}</h2>
          <p className="text-text-muted">{t("contacts.lead")}</p>
          {parent.contacts.length === 0 && <p className="text-text-muted">{t("contacts.empty")}</p>}
          <ContactsEditor
            parentId={parent.id}
            parentName={parent.name}
            contacts={parent.contacts}
            max={planLimits(account.plan).contacts}
            onboarding
            addHeading="onboarding-add-contact"
          />
          {parent.contacts.length > 0 && (
            <ButtonLink href="/dashboard?setup=done" className="self-start">
              {t("contacts.finish")}
            </ButtonLink>
          )}
        </div>
      )}
      {step === 4 && (
        <section className="flex flex-col items-start gap-4 rule-block rounded-card border-border bg-ok-soft p-7 text-ok-text">
          <h2 className="text-3xl">{t("complete.title")}</h2>
          <p>{t("complete.body")}</p>
          <ButtonLink href="/dashboard" variant="inverse">{t("complete.dashboard")}</ButtonLink>
        </section>
      )}
    </div>
  );
}
