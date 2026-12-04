import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/admin/session";
import { uuidPattern } from "@/lib/whatsapp/security";

export const instant = false;

export default async function AdminAccount({ params }: PageProps<"/[locale]/admin/accounts/[id]">) {
  const { admin } = await requireAdmin();
  const { id } = await params;
  if (!uuidPattern.test(id)) notFound();
  const [account, t] = await Promise.all([admin.account(id), getTranslations("admin")]);
  if (!account) notFound();
  const details = [[t("email"), account.email], [t("plan"), t(`plans.${account.plan ?? "none"}`)], [t("market"), t(`markets.${account.market}`)],
    [t("accountStatus"), t(`subscription.${account.subscription_status}`)], [t("joined"), account.created_at.slice(0, 10)]];
  return (
    <>
      <div className="flex flex-col items-start gap-3"><Link href="/admin/accounts">{t("backAccounts")}</Link><h1 className="wrap-anywhere text-page-mobile md:text-4xl">{account.name || account.email}</h1></div>
      <dl className="grid max-w-text gap-4 rule-block border-border-strong bg-surface p-6 sm:grid-cols-2">
        {details.map(([key, value]) => <div key={key}><dt className="text-sm text-text-muted">{key}</dt><dd className="wrap-anywhere">{value}</dd></div>)}
      </dl>
      <section className="max-w-text">
        <h2 className="mb-4 text-block">{t("parents")}</h2>
        {account.parents.length ? <ul className="divide-y divide-border rule-block border-border-strong bg-surface">{account.parents.map((parent) => (
          <li key={parent.id} className="flex flex-col gap-1 p-5">
            <strong>{parent.name}</strong><bdi className="font-mono text-sm">{parent.whatsapp_number}</bdi>
            <p className="text-sm text-text-muted">{t("parentSchedule", { time: parent.checkin_time.slice(0, 5), zone: parent.timezone })}</p>
            <p className="text-sm text-text-muted">{t(parent.active ? "active" : "inactive")}</p>
          </li>
        ))}</ul> : <p className="text-text-muted">{t("noParents")}</p>}
      </section>
    </>
  );
}
