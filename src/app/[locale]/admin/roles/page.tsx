import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { manageAdmin } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/AdminActionForm";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getAdmins } from "@/lib/admin/data";
import { getAdminContext } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";

async function Content() {
  const [session, context, t] = await Promise.all([getSession(), getAdminContext(), getTranslations("admin.roles")]);
  if (!session) redirect("/admin");
  if (!context) notFound();
  const list = await getAdmins(context);
  return (
    <AdminFrame active="roles" title={t("title")}>
      <ul className="flex flex-col gap-3">
        {list.map(({ email, role, from_environment }) => (
          <li key={email}>
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">{email}</p>
                {from_environment && <p className="text-sm text-text-muted">{t("environment")}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={role === "owner" ? "success" : "neutral"}>{t(role)}</Badge>
                {context.role === "owner" && role === "admin" && !from_environment && email !== context.user.email && (
                  <AdminActionForm action={manageAdmin} label={t("remove")} accessibleLabel={t("removeName", { email })} variant="secondary">
                    <input type="hidden" name="operation" value="remove-admin" />
                    <input type="hidden" name="email" value={email} />
                  </AdminActionForm>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>
      {context.role === "owner" ? (
        <Card>
          <AdminActionForm action={manageAdmin} label={t("add")}>
            <input type="hidden" name="operation" value="add-admin" />
            <label htmlFor="admin-email" className="font-bold">{t("email")}</label>
            <Input id="admin-email" name="email" type="email" required />
          </AdminActionForm>
        </Card>
      ) : <p data-clear-state className="text-text-muted">{t("readOnly")}</p>}
    </AdminFrame>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="admin-roles" />}><Content /></Suspense>;
}
