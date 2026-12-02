import { useTranslations } from "next-intl";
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
  step: 1 | 2 | 3;
  account: Account;
  parent?: ParentWithContacts;
}) {
  const t = useTranslations("onboarding");
  return (
    <div className="flex flex-col gap-10">
      <div className="flex max-w-text flex-col gap-4">
        <h1 className="text-3xl">{t("title")}</h1>
        <p className="text-text-muted">{t("lead")}</p>
      </div>
      <OnboardingSteps current={step} />
      {step === 1 && <PlanStep currency={account.currency === "PKR" ? "pkr" : "usd"} initial={account.plan} />}
      {step === 2 && (
        <div className="flex flex-col gap-6">
          <h2 className="text-2xl">{t("parent.title")}</h2>
          <ParentForm submitLabel={t("parent.submit")} />
        </div>
      )}
      {step === 3 && parent && (
        <div className="flex max-w-text flex-col gap-6">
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
            <ButtonLink href="/dashboard" className="self-start">
              {t("contacts.finish")}
            </ButtonLink>
          )}
        </div>
      )}
    </div>
  );
}
