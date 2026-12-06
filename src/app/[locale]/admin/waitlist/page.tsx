import { getTranslations } from "next-intl/server";
import { AdminPagination, adminPage } from "@/components/sections/AdminPagination";
import { AdminTable } from "@/components/sections/AdminTable";
import { buttonClasses } from "@/components/ui/Button";
import { requireAdmin } from "@/lib/admin/session";
import { adminPageSize } from "@/lib/admin/store";

export const instant = false;

export default async function AdminWaitlist({ searchParams }: PageProps<"/[locale]/admin/waitlist">) {
  const { admin } = await requireAdmin();
  const page = adminPage((await searchParams).page);
  const [rows, t, fields] = await Promise.all([admin.waitlist(page), getTranslations("admin"), getTranslations("waitlist.fields")]);
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4"><h1 className="text-page-mobile md:text-4xl">{t("waitlist")}</h1><a className={buttonClasses("secondary")} href="/api/admin/waitlist" download>{t("export")}</a></div>
      {rows.length ? (
        <AdminTable label={t("waitlist")} columns={[fields("name"), fields("whatsapp"), t("joined")]}>
          {rows.slice(0, adminPageSize).map((entry) => (
            <tr key={entry.id}>
              <th scope="row" className="px-5 py-3 text-start">
                {entry.name}<p className="wrap-anywhere text-sm font-regular text-text-muted">{entry.email}</p>
              </th>
              <td className="px-5 py-3">
                <bdi className="font-mono text-sm">{entry.whatsapp_number}</bdi>
                <p className="text-sm text-text-muted">{t("waitlistLocation", { city: entry.parent_city, country: entry.payer_country })}</p>
              </td>
              <td className="px-5 py-3"><time className="font-mono text-sm" dateTime={entry.created_at}>{entry.created_at.slice(0, 10)}</time></td>
            </tr>
          ))}
        </AdminTable>
      ) : <p className="rounded-card bg-surface-soft p-6 text-text-muted">{t("noWaitlist")}</p>}
      <AdminPagination page={page} more={rows.length > adminPageSize} href="/admin/waitlist" />
    </>
  );
}
