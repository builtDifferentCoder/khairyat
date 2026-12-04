import { getTranslations } from "next-intl/server";
import { AdminPagination, adminPage } from "@/components/sections/AdminPagination";
import { buttonClasses } from "@/components/ui/Button";
import { requireAdmin } from "@/lib/admin/session";
import { adminPageSize } from "@/lib/admin/store";

export const instant = false;

export default async function AdminWaitlist({ searchParams }: PageProps<"/[locale]/admin/waitlist">) {
  const { admin } = await requireAdmin();
  const page = adminPage((await searchParams).page);
  const [rows, t] = await Promise.all([admin.waitlist(page), getTranslations("admin")]);
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4"><h1 className="text-page-mobile md:text-4xl">{t("waitlist")}</h1><a className={buttonClasses("secondary")} href="/api/admin/waitlist" download>{t("export")}</a></div>
      {rows.length ? <ul className="divide-y divide-border rule-block border-border-strong bg-surface">{rows.slice(0, adminPageSize).map((entry) => (
        <li key={entry.id} className="grid gap-2 p-5 md:grid-cols-3">
          <div className="min-w-0"><strong>{entry.name}</strong><p className="wrap-anywhere text-sm text-text-muted">{entry.email}</p></div>
          <div><bdi className="font-mono text-sm">{entry.whatsapp_number}</bdi><p className="text-sm text-text-muted">{t("waitlistLocation", { city: entry.parent_city, country: entry.payer_country })}</p></div>
          <time className="font-mono text-sm text-text-muted" dateTime={entry.created_at}>{entry.created_at.slice(0, 10)}</time>
        </li>
      ))}</ul> : <p className="text-text-muted">{t("noWaitlist")}</p>}
      <AdminPagination page={page} more={rows.length > adminPageSize} href="/admin/waitlist" />
    </>
  );
}
