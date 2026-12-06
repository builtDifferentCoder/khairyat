"use client";

import { Check } from "lucide-react";
import { useActionState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { SunIllustration } from "@/components/ui/SunIllustration";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { AckHeader } from "./AckHeader";
import { AckUnavailable } from "./AckUnavailable";
import { confirmAck } from "./actions";

type AckFormProps = {
  token: string;
  name: string;
  checkin: string | null;
  reminder: string;
  backup: string | null;
  alertTime: string | null;
  next: string;
  needsHelp: boolean;
  today: boolean;
};

const mono = (text: ReactNode) => <span className="font-mono font-bold">{text}</span>;

export function AckForm({ token, name, checkin, reminder, backup, alertTime, next, needsHelp, today }: AckFormProps) {
  const t = useTranslations("ack");
  const [state, submit, pending] = useActionState(async () => confirmAck(token), null);

  if (state?.status === "unavailable") return <AckUnavailable />;

  if (state?.status === "confirmed") {
    return (
      <div className="flex min-h-dvh flex-col bg-bg">
        <AckHeader />
        <main className="flex-1">
          <Container role="status" className="flex max-w-text flex-col gap-5 py-12">
            <div className="relative grid size-24 place-items-center text-on-bright">
              <SunIllustration className="absolute inset-0" />
              <Check aria-hidden="true" className="relative size-10" />
            </div>
            <h1 className="text-page-mobile md:text-ack-done">{t("confirmedTitle")}</h1>
            <p>{t.rich("confirmedBody", { name, time: state.time, mono })}</p>
            <p>{t.rich(today ? "next" : "daily", { time: next, mono })}</p>
            <ButtonLink variant="inverse" href="/dashboard" className="mt-3 py-4">{t("dashboard")}</ButtonLink>
          </Container>
        </main>

      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <AckHeader />
      <main className="flex-1">
        <div className="rounded-b-band bg-alert-soft text-alert-text">
          <Container className="max-w-text space-y-3 py-8">
            <p className="font-mono text-sm">{alertTime ? t("eyebrow", { time: alertTime }) : t("alert")}</p>
            <h1 className="text-hero-mobile">{t(needsHelp ? "helpTitle" : today ? "title" : "earlierTitle", { name })}</h1>
            {!needsHelp && checkin && <p>{t.rich("body", { checkin, reminder, mono })}</p>}
          </Container>
        </div>
        <Container className="flex max-w-text flex-col gap-4 py-7">
          <p>{backup ? t.rich("instruction", { backup, mono }) : t("instructionSimple")}</p>
          <form action={submit}><Button type="submit" disabled={pending} className="w-full py-5">{t("confirm")}</Button></form>
          <p className="rule-control rounded-card border-border bg-surface p-4 text-sm">{t.rich("notice", { b: (text) => <strong>{text}</strong> })}</p>
        </Container>
      </main>

    </div>
  );
}
