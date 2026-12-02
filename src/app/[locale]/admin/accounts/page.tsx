import { getTranslations } from "next-intl/server";
import { AdminPagination, adminPage } from "@/components/sections/AdminPagination";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/admin/session";
import { adminPageSize } from "@/lib/admin/store";

export const instant = false;

export default async function AdminAccounts({ searchParams }: PageProps<"/[locale]/admin/accounts">) {
  const { admin } = await requireAdmin();
  const page = adminPage((await searchParams).page);
  const [rows, t] = await Promise.all([admin.accounts(page), getTranslations({ locale: "en", namespace: "admin" })]);
  return (
    <>
      <h1 className="text-3xl">{t("accounts")}</h1>
      {rows.length ? (
        <ul className="divide-y divide-border border-y border-border">
          {rows.slice(0, adminPageSize).map((row) => <li key={row.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4">
            <div className="min-w-0"><Link className="wrap-anywhere font-semibold" href={`/admin/accounts/${row.id}`}>{row.name || row.email}</Link>
              {row.name && <p className="wrap-anywhere text-sm text-text-muted">{row.email}</p>}</div>
            <span className="text-sm text-text-muted">{t(`subscription.${row.subscription_status}`)}</span>
          </li>)}
        </ul>
      ) : <p className="text-text-muted">{t("noAccounts")}</p>}
      <AdminPagination page={page} more={rows.length > adminPageSize} href="/admin/accounts" />
    </>
  );
}
