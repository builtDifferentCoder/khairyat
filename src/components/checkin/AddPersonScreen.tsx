import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { AppFrame } from "@/components/checkin/AppFrame";
import { PersonForm } from "@/components/checkin/PersonForm";
import { SetupProgress } from "@/components/checkin/SetupProgress";
import { ButtonLink } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { requireProfile } from "@/lib/checkin/session";

export async function AddPersonScreen({ setup }: { setup: boolean }) {
  const [app, t] = await Promise.all([requireProfile(), getTranslations()]);
  const people = await app.store.people();
  if (setup && people.length) redirect("/today");
  const content = (
    <>
      {setup ? <SetupProgress step={3} /> : (
        <Link href="/people" className="inline-flex min-h-control items-center gap-2 self-start text-text-muted">
          <ArrowLeft aria-hidden="true" className="size-5" />{t("checkin.people.back")}
        </Link>
      )}
      <h1 className="text-app-heading">{t("checkin.people.title")}</h1>
      <p className="text-text-muted">{t("checkin.people.addHint")}</p>
      {people.filter(({ status }) => status === "invited" || status === "accepted").length >= 5 ? (
        <>
          <p role="status">{t("checkin.forms.limit")}</p>
          <ButtonLink href="/people" variant="secondary">{t("tabs.people")}</ButtonLink>
        </>
      ) : <PersonForm setup={setup} />}
    </>
  );
  return setup ? (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col gap-4 px-5 py-6 md:px-6 md:py-10">{content}</main>
  ) : (
    <AppFrame active="people">
      <div className="flex w-full max-w-app flex-col gap-4">{content}</div>
    </AppFrame>
  );
}
