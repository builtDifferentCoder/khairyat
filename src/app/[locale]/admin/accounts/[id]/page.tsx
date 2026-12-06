import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AdminTable } from "@/components/sections/AdminTable";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/admin/session";
import { uuidPattern } from "@/lib/whatsapp/security";

export const instant = false;

export default async function AdminAccount({ params }: PageProps<"/[locale]/admin/accounts/[id]">) {
  const { admin } = await requireAdmin();
  const { id } = await params;
  if (!uuidPattern.test(id)) notFound();
  const [account, t, parentFields] = await Promise.all([admin.account(id), getTranslations("admin"), getTranslations("parentForm")]);
  if (!account) notFound();
  const details = [[t("email"), account.email], [t("plan"), t(`plans.${account.plan ?? "none"}`)], [t("market"), t(`markets.${account.market}`)],
    [t("accountStatus"), t(`subscription.${account.subscription_status}`)], [t("joined"), account.created_at.slice(0, 10)]];
  return (
    <>
      <div className="flex flex-col items-start gap-3"><Link href="/admin/accounts" className="text-action-text underline">{t("backAccounts")}</Link><h1 className="wrap-anywhere text-page-mobile md:text-4xl">{account.name || account.email}</h1></div>
      <dl className="grid max-w-text gap-4 rule-block rounded-card border-border bg-surface p-6 sm:grid-cols-2">
        {details.map(([key, value]) => <div key={key}><dt className="text-sm text-text-muted">{key}</dt><dd className="wrap-anywhere">{value}</dd></div>)}
      </dl>
      <section>
        <h2 className="mb-4 text-block">{t("parents")}</h2>
        {account.parents.length ? (
          <AdminTable label={t("parents")} columns={[t("parent"), parentFields("whatsapp"), parentFields("checkinTime"), t("replyStatus")]}>
            {account.parents.map((parent) => (
              <tr key={parent.id}>
                <th scope="row" className="px-5 py-3 text-start">{parent.name}</th>
                <td className="px-5 py-3"><bdi className="font-mono text-sm">{parent.whatsapp_number}</bdi></td>
                <td className="px-5 py-3 font-mono text-sm">{t("parentSchedule", { time: parent.checkin_time.slice(0, 5), zone: parent.timezone })}</td>
                <td className="px-5 py-3">{t(parent.active ? "active" : "inactive")}</td>
              </tr>
            ))}
          </AdminTable>
        ) : <p className="text-text-muted">{t("noParents")}</p>}
      </section>
    </>
  );
}
