import { getLocale, getTranslations } from "next-intl/server";
import { NotFoundView } from "@/components/sections/NotFoundView";
import { getPathname } from "@/i18n/navigation";

export default async function NotFound() {
  const locale = await getLocale();
  const t = await getTranslations();
  return <NotFoundView home={getPathname({ href: "/", locale })} brand={t("nav.brand")} title={t("notFound.title")} body={t("notFound.body")} cta={t("notFound.cta")} />;
}
