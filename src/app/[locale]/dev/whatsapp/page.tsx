import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { localDateTime } from "@/lib/dashboard/status";
import { simulatorAllowed } from "@/lib/whatsapp/config";
import { currentSimulation } from "@/lib/whatsapp/runtime";
import { jumpForward, startSimulation, tapReply } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[locale]/dev/whatsapp">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dev" });
  return { title: t("sim"), robots: { index: false, follow: false } };
}
export const instant = false;


async function Simulator({ params }: Pick<PageProps<"/[locale]/dev/whatsapp">, "params">) {
  await connection();
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const session = await currentSimulation();
  const simulation = session?.language === locale ? session : null;
  const messages = simulation?.outbox ?? [];
  const phones = [...new Set(messages.map(({ to }) => to))];
  return (
    <>
      <form action={startSimulation}>
        <Button type="submit">{t(simulation ? "dev.restart" : "dev.start")}</Button>
      </form>
      {simulation && (
        <>
          <div className="flex flex-col gap-3">
            <p>{t.rich("dev.simTime", {
              time: localDateTime(simulation.now, "Asia/Karachi"),
              mono: (text) => <time dateTime={simulation.now.toISOString()} className="font-mono">{text}</time>,
            })}</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("dev.jump")}>
              {[1, 30, 60, 120, 240].map((minutes) => (
                <form action={jumpForward.bind(null, minutes)} key={minutes}>
                  <Button type="submit" variant="secondary">{t("dev.minutes", { minutes })}</Button>
                </form>
              ))}
            </div>
          </div>
          {phones.map((phone) => (
            <section key={phone} className="rule-block border-border-strong bg-surface p-4">
              <h2 className="font-mono text-lg">{phone}</h2>
              <ul className="divide-y divide-border">
                {messages.filter((message) => message.to === phone).map((message) => (
                  <li key={message.id} className="flex flex-col gap-2 py-3">
                    <h3 className="font-semibold">{message.kind === "email" ? t("dev.emailFallback") : t(`admin.kind.${message.kind}`)}</h3>
                    <p>{message.body}</p>
                    {message.checkinId && (
                      <div className="flex flex-wrap gap-2">
                        <form action={tapReply.bind(null, message.checkinId, "fine")}><Button type="submit" variant="secondary">{t("how.chat.ok")}</Button></form>
                        <form action={tapReply.bind(null, message.checkinId, "help")}><Button type="submit" variant="secondary">{t("how.chat.help")}</Button></form>
                      </div>
                    )}
                    {message.ackToken && <Link href={`/ack/${message.ackToken}`} prefetch={false}>{t("ack.confirm")}</Link>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
}

export default async function WhatsAppSimulator({ params }: PageProps<"/[locale]/dev/whatsapp">) {
  if (!simulatorAllowed()) notFound();
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("dev");
  return (
    <main className="mx-auto flex max-w-text flex-col gap-6 px-4 py-12">
      <h1 className="text-3xl">{t("sim")}</h1>
      <Suspense fallback={null}><Simulator params={params} /></Suspense>
    </main>
  );
}
