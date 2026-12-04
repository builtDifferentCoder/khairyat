import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

export function Logo({ className }: { className?: string }) {
  const t = useTranslations("nav");
  return (
    <span
      className={cn("inline-flex items-baseline font-display text-2xl tracking-wordmark", className)}
    >
      {t("brand")}
      <span aria-hidden="true" className="text-brand-dot">{"."}</span>
    </span>
  );
}
