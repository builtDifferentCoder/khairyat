import { getTranslations } from "next-intl/server";
import { ManualReplyForm } from "@/components/sections/ManualReplyForm";
import { ManualSendControls } from "@/components/sections/ManualSendControls";
import { Status } from "@/components/ui/Status";
import { requireAdmin } from "@/lib/admin/session";
import { localTime, STATUS_KIND } from "@/lib/dashboard/status";
import { whatsappLink } from "@/lib/whatsapp/manual";
import { markManualSent, saveManualReply } from "./actions";

export const instant = false;

export default async function AdminToday() {
  const { admin, engine, now } = await requireAdmin();
  const [checkins, queue, t] = await Promise.all([admin.today(now), engine.manual?.list(now.toISOString()), getTranslations({ locale: "en", namespace: "admin" })]);
  const sendLabels = { copy: t("copy"), copied: t("copied"), copyError: t("copyError"), open: t("openWhatsapp"), sent: t("markSent"), stale: t("stale") };
  return (
    <>
      <h1 className="text-3xl">{t("today")}</h1>
      <section className="flex flex-col gap-4">
        <h2 className="text-xl">{t("toSend")}</h2>
        {queue?.length ? (
          <ul className="divide-y divide-border border-y border-border">{queue.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 py-5">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h3 className="wrap-anywhere text-lg">{item.name}</h3>
                <bdi className="font-mono text-sm">{item.phone}</bdi>
                <span className="text-sm text-text-muted">{t(`kind.${item.kind}`)}</span>
              </div>
              <p lang={item.language} dir={item.language === "ur" ? "rtl" : "ltr"} className="max-w-text rounded-md border border-border bg-surface p-4 whitespace-pre-wrap wrap-anywhere">{item.text}</p>
              <ManualSendControls text={item.text} href={whatsappLink(item.phone, item.text)} mark={markManualSent.bind(null, item.id)} labels={sendLabels} />
            </li>
          ))}</ul>
        ) : <p className="text-text-muted">{t(queue ? "emptyQueue" : "manualOff")}</p>}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-xl">{t("dueCheckins")}</h2>
        {checkins.length ? <ul className="divide-y divide-border border-y border-border">{checkins.map((checkin) => (
          <li key={checkin.id} className="flex flex-col gap-3 py-5">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h3 className="wrap-anywhere text-lg">{checkin.parent.name}</h3>
              <time dateTime={checkin.scheduled_at} className="font-mono text-sm">{localTime(checkin.scheduled_at, checkin.parent.timezone)}</time>
            </div>
            <Status status={STATUS_KIND[checkin.status]} label={t(`status.${checkin.status}`)} />
            {checkin.manual_no_reply_at && checkin.status !== "replied_ok" && checkin.status !== "needs_help" && <p className="text-sm text-text-muted">{t("noReplyRecorded")}</p>}
            {engine.manual && checkin.sent_at && <ManualReplyForm status={checkin.status} save={saveManualReply.bind(null, checkin.id)} labels={{
              group: t("recordFor", { name: checkin.parent.name }), fine: t("fine"), help: t("help"), none: t("none"), failed: t("replyFailed"),
            }} />}
          </li>
        ))}</ul> : <p className="text-text-muted">{t("emptyCheckins")}</p>}
      </section>
    </>
  );
}
