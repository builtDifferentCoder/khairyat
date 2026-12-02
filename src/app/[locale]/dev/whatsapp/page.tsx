import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { localDateTime } from "@/lib/dashboard/status";
import { simulatorAllowed } from "@/lib/whatsapp/config";
import { currentSimulation } from "@/lib/whatsapp/runtime";
import { jumpForward, startSimulation, tapReply } from "./actions";

export const metadata: Metadata = { title: "WhatsApp simulator", robots: { index: false, follow: false } };
export const instant = false;

const labels = { checkin: "Check-in", reminder: "Reminder", missed: "Missed check-in alert", help: "Need help alert", backup: "Backup contact alert", thanks: "Thank-you", email: "Email fallback" };

async function Simulator({ params }: Pick<PageProps<"/[locale]/dev/whatsapp">, "params">) {
  await connection();
  setRequestLocale((await params).locale);
  const simulation = await currentSimulation();
  const messages = simulation?.outbox ?? [];
  const phones = [...new Set(messages.map(({ to }) => to))];
  return (
    <>
      <form action={startSimulation}>
        <Button type="submit">{simulation ? "Restart morning" : "Start morning"}</Button>
      </form>
      {simulation && (
        <>
          <div className="flex flex-col gap-3">
            <p>Simulated time <time dateTime={simulation.now.toISOString()} className="font-mono">{localDateTime(simulation.now, "Asia/Karachi")}</time> (Karachi)</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Jump forward">
              {[1, 30, 60, 120, 240].map((minutes) => (
                <form action={jumpForward.bind(null, minutes)} key={minutes}>
                  <Button type="submit" variant="secondary">+{minutes} min</Button>
                </form>
              ))}
            </div>
          </div>
          {phones.map((phone) => (
            <section key={phone} className="rounded-md border border-border p-4">
              <h2 className="font-mono text-lg">{phone}</h2>
              <ul className="divide-y divide-border">
                {messages.filter((message) => message.to === phone).map((message) => (
                  <li key={message.id} className="flex flex-col gap-2 py-3">
                    <h3 className="font-semibold">{labels[message.kind]}</h3>
                    <p>{message.body}</p>
                    {message.checkinId && (
                      <div className="flex flex-wrap gap-2">
                        <form action={tapReply.bind(null, message.checkinId, "fine")}><Button type="submit" variant="secondary">I&apos;m fine</Button></form>
                        <form action={tapReply.bind(null, message.checkinId, "help")}><Button type="submit" variant="secondary">Need help</Button></form>
                      </div>
                    )}
                    {message.ackToken && <Link href={`/ack/${message.ackToken}`} prefetch={false}>Checked, all good</Link>}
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
  return (
    <main className="mx-auto flex max-w-text flex-col gap-6 px-4 py-12" lang="en" dir="ltr">
      <h1 className="text-3xl">WhatsApp simulator</h1>
      <Suspense fallback={null}><Simulator params={params} /></Suspense>
    </main>
  );
}
