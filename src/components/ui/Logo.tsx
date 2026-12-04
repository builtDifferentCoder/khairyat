import { useTranslations } from "next-intl";
import { Wordmark } from "./Wordmark";

export function Logo({ className }: { className?: string }) {
  const t = useTranslations("nav");
  return <Wordmark name={t("brand")} className={className} />;
}
