import { useLocale } from "next-intl";
import { cn } from "@/lib/cn";

export function Logo({ className, locale }: { className?: string; locale?: string }) {
  const currentLocale = useLocale();
  const urdu = (locale ?? currentLocale) === "ur";
  return (
    <span
      dir={urdu ? "rtl" : "ltr"}
      className={cn("inline-flex items-baseline font-display text-2xl tracking-wordmark", className)}
    >
      {urdu ? "?????" : "KHAIRYAT"}
      <span aria-hidden="true" className="text-brand-dot">{"."}</span>
    </span>
  );
}
