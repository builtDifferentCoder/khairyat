import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/admin/session";
import { STATUS_KIND } from "@/lib/dashboard/status";
import { Status } from "@/components/ui/Status";

export const instant = false;

export default async function AdminOverview() {
  const { admin, now } = await requireAdmin();
  const [summary, t] = await Promise.all([admin.overview(now), getTranslations("admin")]);
  const metrics = [
    [t("accounts"), summary.accounts], [t("activeParents"), summary.activeParents], [t("openAlerts"), summary.openAlerts],
    [t("failedSends"), summary.failedSends], [t("messageCost"), new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 5 }).format(summary.monthlyCost)],
  ];
  return (
    <>
      <h1 className="text-page-mobile md:text-4xl">{t("overviewTitle")}</h1>
      <dl className="grid grid-cols-2 gap-px rule-block border-border-strong bg-border-strong md:grid-cols-5">
        {metrics.map(([label, value]) => <div key={label} className="flex flex-col gap-2 bg-surface p-5"><dt className="text-sm text-text-muted">{label}</dt><dd className="font-mono text-xl tabular">{value}</dd></div>)}
      </dl>
      <section className="max-w-text">
        <h2 className="mb-4 text-block">{t("checkinsToday")}</h2>
        <ul className="divide-y divide-border rule-block border-border-strong bg-surface">
          {(Object.keys(STATUS_KIND) as Array<keyof typeof STATUS_KIND>).map((status) => (
            <li key={status} className="flex items-center justify-between gap-3 px-5 py-3">
              <Status status={STATUS_KIND[status]} label={t(`status.${status}`)} /><span className="font-mono tabular">{summary.statuses[status] ?? 0}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
