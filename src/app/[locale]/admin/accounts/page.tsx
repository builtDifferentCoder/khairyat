import { getTranslations } from "next-intl/server";
import { AdminPagination, adminPage } from "@/components/sections/AdminPagination";
import { AdminTable } from "@/components/sections/AdminTable";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/admin/session";
import { adminPageSize } from "@/lib/admin/store";

export const instant = false;

export default async function AdminAccounts({ searchParams }: PageProps<"/[locale]/admin/accounts">) {
  const { admin } = await requireAdmin();
  const page = adminPage((await searchParams).page);
  const [rows, t] = await Promise.all([admin.accounts(page), getTranslations("admin")]);
  return (
    <>
      <h1 className="text-page-mobile md:text-4xl">{t("accounts")}</h1>
      {rows.length ? (
        <AdminTable label={t("accounts")} columns={[t("accounts"), t("accountStatus")]}>
          {rows.slice(0, adminPageSize).map((row) => (
            <tr key={row.id}>
              <th scope="row" className="px-5 py-3 text-start">
                <Link className="wrap-anywhere font-bold text-action-text hover:underline" href={`/admin/accounts/${row.id}`}>{row.name || row.email}</Link>
                {row.name && <p className="wrap-anywhere text-sm font-regular text-text-muted">{row.email}</p>}
              </th>
              <td className="px-5 py-3">{t(`subscription.${row.subscription_status}`)}</td>
            </tr>
          ))}
        </AdminTable>
      ) : <p className="text-text-muted">{t("noAccounts")}</p>}
      <AdminPagination page={page} more={rows.length > adminPageSize} href="/admin/accounts" />
    </>
  );
}
