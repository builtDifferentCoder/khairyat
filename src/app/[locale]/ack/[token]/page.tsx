import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { localDate, localTime } from "@/lib/dashboard/status";
import { MINUTE } from "@/lib/whatsapp/escalation";
import { engineContext } from "@/lib/whatsapp/runtime";
import { verifyAck } from "@/lib/whatsapp/security";
import { AckForm } from "./AckForm";
import { AckUnavailable } from "./AckUnavailable";

export async function generateMetadata({ params }: PageProps<"/[locale]/ack/[token]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ack" });
  return { referrer: "no-referrer", robots: { index: false, follow: false }, title: t("metaTitle") };
}

export const instant = false;

async function AckContent({ params }: Pick<PageProps<"/[locale]/ack/[token]">, "params">) {
  await connection();
  const { locale, token } = await params;
  setRequestLocale(locale);
  const context = await engineContext();
  const valid = context && verifyAck(token, context.now, context.engine.ackSecret);
  const details = valid && await context.engine.store.ackDetails(valid);

  if (!context || !details) return <AckUnavailable />;
  const { parent, scheduledAt, sentAt, alertAt, needsHelp } = details;
  const timeAt = (at: string | Date) => localTime(at, parent.timezone);
  const after = (minutes: number) => new Date(Date.parse(scheduledAt) + minutes * MINUTE);
  const today = localDate(scheduledAt, parent.timezone) === localDate(context.now, parent.timezone);
  const backup = after(parent.backup_after_min);
  return (
    <AckForm
      token={token}
      name={parent.name}
      checkin={sentAt ? timeAt(sentAt) : null}
      reminder={timeAt(after(parent.reminder_after_min))}
      backup={!needsHelp && backup > context.now ? timeAt(backup) : null}
      alertTime={alertAt && today ? timeAt(alertAt) : null}
      next={parent.checkin_time.slice(0, 5)}
      needsHelp={needsHelp}
      today={today}
    />
  );
}

export default function AckPage({ params }: PageProps<"/[locale]/ack/[token]">) {
  return <Suspense fallback={null}><AckContent params={params} /></Suspense>;
}
