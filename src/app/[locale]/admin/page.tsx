import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/admin/session";
import { STATUS_KIND } from "@/lib/dashboard/status";
import { Status } from "@/components/ui/Status";

export const instant = false;

export default async function AdminOverview() {
  const { admin, now } = await requireAdmin();
  const [summary, t] = await Promise.all([admin.overview(now), getTranslations({ locale: "en", namespace: "admin" })]);
  const metrics = [
    [t("accounts"), summary.accounts], [t("activeParents"), summary.activeParents], [t("openAlerts"), summary.openAlerts],
    [t("failedSends"), summary.failedSends], [t("messageCost"), new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 5 }).format(summary.monthlyCost)],
  ];
  return (
    <>
      <h1 className="text-3xl">{t("overviewTitle")}</h1>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-border py-5 md:grid-cols-5">
        {metrics.map(([label, value]) => <div key={label} className="flex flex-col gap-2"><dt className="text-sm text-text-muted">{label}</dt><dd className="font-mono text-xl tabular">{value}</dd></div>)}
      </dl>
      <section className="max-w-text">
        <h2 className="mb-3 text-xl">{t("checkinsToday")}</h2>
        <ul className="divide-y divide-border border-y border-border">
          {(Object.keys(STATUS_KIND) as Array<keyof typeof STATUS_KIND>).map((status) => (
            <li key={status} className="flex items-center justify-between gap-3 py-3">
              <Status status={STATUS_KIND[status]} label={t(`status.${status}`)} /><span className="font-mono tabular">{summary.statuses[status] ?? 0}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
