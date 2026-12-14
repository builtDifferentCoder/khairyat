import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { adminDate } from "@/components/admin/AdminOverview";
import { AdminUserDetails } from "@/components/admin/AdminUserDetails";
import { AdminUserDialog } from "@/components/admin/AdminUserDialog";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { getUserDetail, getUsers, pageSize, userSorts } from "@/lib/admin/data";
import { adminUserMonth, adminUsersUrl } from "@/lib/admin/users-url";
import { getAdminContext } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";

async function Content({ searchParams }: { searchParams: PageProps<"/[locale]/admin/users">["searchParams"] }) {
  const [session, context, params, t] = await Promise.all([getSession(), getAdminContext(), searchParams, getTranslations("admin.users")]);
  if (!session) redirect("/admin");
  if (!context) notFound();
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const sort = userSorts.find((item) => item === params.sort) ?? "joined";
  const page = Math.min(10_000, Math.max(1, typeof params.page === "string" ? Number.parseInt(params.page, 10) || 1 : 1));
  const filters = { q: search, sort, page };
  const selected = z.uuid().safeParse(params.user);
  const month = adminUserMonth(params.month);
  const [{ rows, total }, detail] = await Promise.all([
    getUsers(context, search, sort, page),
    selected.success ? getUserDetail(context, selected.data, month) : null,
  ]);
  const listUrl = adminUsersUrl(filters);
  if (params.user !== undefined && !detail) redirect(listUrl);
  const pageUrl = (next: number) => adminUsersUrl({ ...filters, page: next });

  return (
    <AdminFrame active="users" title={t("title")}>
      {params.deleted === "1" && <Notice tone="success">{t("deleted")}</Notice>}
      <form method="get" action="/admin/users" className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label htmlFor="admin-search" className="font-bold">{t("search")}</label>
          <Input id="admin-search" type="search" name="q" defaultValue={search} maxLength={100} />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor="admin-sort" className="font-bold">{t("sort")}</label>
          <select id="admin-sort" name="sort" defaultValue={sort}
            className="min-h-control w-full min-w-0 rounded-input border border-border-strong bg-surface px-3 text-text hover:bg-surface-soft active:bg-bg-warm">
            {userSorts.map((option) => <option key={option} value={option}>{t(option)}</option>)}
          </select>
        </div>
        <Button type="submit">{t("apply")}</Button>
      </form>
      {rows.length ? (
        <div className="rounded-card border border-border bg-surface">
          <table className="w-full table-fixed text-start text-sm">
            <caption className="sr-only">{t("title")}</caption>
            <thead className="text-text-muted">
              <tr>
                <th scope="col" className="p-3 text-start md:w-1/3 lg:w-1/4">{t("name")} / {t("email")}</th>
                <th scope="col" className="hidden p-3 text-start md:table-cell">{t("timezone")}</th>
                <th scope="col" className="hidden p-3 text-start lg:table-cell">{t("joined")}</th>
                <th scope="col" className="hidden p-3 text-start md:table-cell">{t("streak")}</th>
                <th scope="col" className="hidden p-3 text-start lg:table-cell">{t("checkin")}</th>
                <th scope="col" className="hidden p-3 text-start lg:table-cell">{t("people")}</th>
                <th scope="col" className="hidden p-3 text-start md:table-cell">{t("push")}</th>
                <th scope="col" className="w-24 p-3 text-start md:w-auto">{t("status")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => (
                <tr key={user.id} className="relative border-t border-border hover:bg-surface-soft focus-within:bg-surface-soft">
                  <td className="p-3">
                    <Link id={`admin-user-${user.id}`} href={adminUsersUrl(filters, { user: user.id })} prefetch={false} scroll={false}
                      aria-haspopup="dialog" className="inline-flex min-h-control w-full min-w-0 flex-col items-start justify-center after:absolute after:inset-0">
                      <strong>{user.name ?? t("anonymous")}</strong>
                      <span className="text-text-muted">{user.email ?? t("unset")}</span>
                    </Link>
                  </td>
                  <td className="hidden p-3 md:table-cell">{user.timezone ?? t("unset")}</td>
                  <td className="hidden p-3 lg:table-cell">{adminDate(user.joined_at)}</td>
                  <td className="hidden p-3 tabular md:table-cell">{user.streak}</td>
                  <td className="hidden p-3 lg:table-cell">{user.last_checkin ? adminDate(user.last_checkin) : t("unset")}</td>
                  <td className="hidden p-3 tabular lg:table-cell">{user.people_count}</td>
                  <td className="hidden p-3 md:table-cell">{t(user.push_enabled ? "on" : "off")}</td>
                  <td className="p-3">
                    <Badge tone={user.status === "active" ? "success" : "warning"} className="max-w-full">{t(user.status)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p>{t("empty")}</p>}
      <nav aria-label={t("pagination")} className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-muted">{t("count", { count: total })} · {t("page", { page })}</p>
        <div className="flex flex-wrap gap-2">
          {page > 1 && <ButtonLink href={pageUrl(page - 1)} variant="secondary">{t("previous")}</ButtonLink>}
          {page * pageSize < total && <ButtonLink href={pageUrl(page + 1)} variant="secondary">{t("next")}</ButtonLink>}
        </div>
      </nav>
      {detail && (
        <AdminUserDialog key={detail.user.id} userId={detail.user.id} closeTo={listUrl}
          title={detail.profile?.display_name || detail.user.email || t("anonymous")}>
          <AdminUserDetails context={context} detail={detail} month={month} filters={filters} />
        </AdminUserDialog>
      )}
    </AdminFrame>
  );
}

export default function Page({ searchParams }: PageProps<"/[locale]/admin/users">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="admin-users" />}><Content searchParams={searchParams} /></Suspense>;
}
