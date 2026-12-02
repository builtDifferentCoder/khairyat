import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";

export function adminPage(value: string | string[] | undefined) {
  return typeof value === "string" && /^\d{1,6}$/.test(value) ? Math.max(1, Number(value)) : 1;
}

export async function AdminPagination({ page, more, href }: { page: number; more: boolean; href: string }) {
  if (page === 1 && !more) return null;
  const t = await getTranslations({ locale: "en", namespace: "admin" });
  return (
    <nav aria-label={t("pagination")} className="flex flex-wrap items-center gap-3">
      {page > 1 && <ButtonLink href={`${href}?page=${page - 1}`} variant="secondary">{t("previous")}</ButtonLink>}
      <span className="text-sm text-text-muted">{t("page", { page })}</span>
      {more && <ButtonLink href={`${href}?page=${page + 1}`} variant="secondary">{t("next")}</ButtonLink>}
    </nav>
  );
}
