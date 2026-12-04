import { getLocale, getTranslations } from "next-intl/server";
import { ManualReplyForm } from "@/components/sections/ManualReplyForm";
import { ManualSendControls } from "@/components/sections/ManualSendControls";
import { Status } from "@/components/ui/Status";
import { requireAdmin } from "@/lib/admin/session";
import { localTime, STATUS_KIND } from "@/lib/dashboard/status";
import { cn } from "@/lib/cn";
import { whatsappLink } from "@/lib/whatsapp/manual";
import { markManualSent, saveManualReply } from "./actions";

export const instant = false;

export default async function AdminToday() {
  const { admin, engine, now } = await requireAdmin();
  const [checkins, queue, t, locale, languages] = await Promise.all([
    admin.today(now), engine.manual?.list(now.toISOString()), getTranslations("admin"), getLocale(), getTranslations("parentForm.languages"),
  ]);
  const sendLabels = { copy: t("copy"), copied: t("copied"), copyError: t("copyError"), open: t("openWhatsapp"), sent: t("markSent"), stale: t("stale") };
  const date = new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric", timeZone: "Asia/Karachi", numberingSystem: "latn" }).format(now);

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-page-mobile md:text-4xl">{t("toSend")}</h1>
        {queue && <p className="font-mono">{t("waiting", { date, count: queue.length })}</p>}
      </div>
      {queue?.length ? (
        <ul className="grid gap-7">{queue.map((item) => {
          const checkin = checkins.find(({ id }) => id === item.checkinId);
          const zone = checkin?.parent.timezone ?? "Asia/Karachi";
          const alert = item.kind === "missed" || item.kind === "help" || item.kind === "backup";
          return (
            <li key={item.id} className="grid rule-block border-border-strong bg-surface md:grid-cols-12">
              <div className={cn("p-5 text-text-on-color md:col-span-2", alert ? "bg-alert" : "bg-ink")}>
                <time className="font-mono text-2xl font-bold" dateTime={item.createdAt}>{localTime(item.createdAt, zone)}</time>
                <p className="text-sm">{t(`kind.${item.kind}`)}</p>
              </div>
              <div className="min-w-0 px-6 py-5 md:col-span-6">
                <p className="wrap-anywhere text-lg font-bold">{item.name}</p>
                <p className="text-sm"><bdi className="font-mono">{item.phone}</bdi>{" · "}{languages(item.language)}</p>
                <p className="mt-3 bg-bg-subtle px-4 py-3 text-md whitespace-pre-wrap wrap-anywhere">{item.language === locale ? item.text : t("otherLanguage", { language: languages(item.language) })}</p>
              </div>
              <div className="flex items-center px-6 py-5 md:col-span-4">
                <ManualSendControls text={item.text} href={whatsappLink(item.phone, item.text)} mark={markManualSent.bind(null, item.id)} labels={sendLabels} />
              </div>
            </li>
          );
        })}</ul>
      ) : <p>{t(queue ? "emptyQueue" : "manualOff")}</p>}
      <section className="flex flex-col gap-4">
        <h2 id="admin-replies" className="text-3xl">{t("dueCheckins")}</h2>
        {checkins.length ? (
          <div tabIndex={0} role="region" aria-labelledby="admin-replies" className="overflow-x-auto rule-block border-border-strong bg-surface">
            <table aria-labelledby="admin-replies" className="w-full min-w-table text-start text-md">
              <thead className="border-b-2 border-border-strong">
                <tr>{(["parent", "sent", "replyStatus", "record"] as const).map(key => <th key={key} scope="col" className="px-5 py-3 text-start">{t(key)}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-border">
                {checkins.map((checkin) => (
                  <tr key={checkin.id}>
                    <th scope="row" className="px-5 py-3 text-start">{checkin.parent.name}</th>
                    <td className="px-5 py-3">
                      <time dateTime={checkin.sent_at ?? checkin.scheduled_at} className="font-mono">{localTime(checkin.sent_at ?? checkin.scheduled_at, checkin.parent.timezone)}</time>
                    </td>
                    <td className="px-5 py-3">
                      <Status status={STATUS_KIND[checkin.status]} label={t(`status.${checkin.status}`)} className={checkin.status === "reminded" ? "bg-warn-bg p-2 text-text-on-warning" : undefined} />
                      {checkin.manual_no_reply_at && checkin.status !== "replied_ok" && checkin.status !== "needs_help" && <p className="mt-2 text-sm">{t("noReplyRecorded")}</p>}
                    </td>
                    <td className="px-5 py-3">
                      {engine.manual && checkin.sent_at && <ManualReplyForm status={checkin.status} save={saveManualReply.bind(null, checkin.id)} labels={{
                        group: t("recordFor", { name: checkin.parent.name }), fine: t("fine"), help: t("help"), none: t("none"), failed: t("replyFailed"),
                      }} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p>{t("emptyCheckins")}</p>}
      </section>
    </>
  );
}
