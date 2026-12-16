import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { logoutAdmin } from "@/app/actions/admin-login";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";

const tabs = [
  { path: "/admin", key: "overview" },
  { path: "/admin/users", key: "users" },
  { path: "/admin/club", key: "club" },
] as const;

export async function AdminFrame({ active, title, children }: { active: (typeof tabs)[number]["key"]; title: string; children: ReactNode }) {
  const t = await getTranslations("admin");
  return (
    <>
      <div className="bg-bg-warm">
        <Container className="flex flex-wrap items-center justify-between gap-3 py-2">
          <nav aria-label={t("nav")} className="flex min-w-0 flex-wrap items-center gap-2">
            {tabs.map(({ path, key }) => (
              <Link key={path} href={path} prefetch={null} data-primary-action={active === "overview" && key === "users" ? true : undefined} aria-current={active === key ? "page" : undefined}
                className={`app-button inline-flex min-h-control items-center rounded-control px-3 text-sm font-bold ${active === key ? "bg-plum text-on-plum" : "text-text"}`}>
                {t(`${key}.title`)}
              </Link>
            ))}
          </nav>
          <form action={logoutAdmin}><Button variant="secondary" type="submit">{t("signOut")}</Button></form>
        </Container>
      </div>
      <main id="main">
        <Container className="flex flex-col gap-6 py-8 md:py-12">
          <h1 className="text-app-heading tracking-heading md:text-page">{title}</h1>
          {children}
        </Container>
      </main>
    </>
  );
}
