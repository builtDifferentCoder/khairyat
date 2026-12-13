import { getTranslations } from "next-intl/server";
import { BrandIcon } from "@/components/ui/Wordmark";
import { cn } from "@/lib/cn";

export async function NotificationPreview({ className, inverse }: { className?: string; inverse?: boolean }) {
  const t = await getTranslations();
  return (
    <div className={cn("flex min-w-0 items-start gap-3 rounded-notification p-4 text-sm",
      inverse ? "bg-plum text-on-plum" : "bg-surface text-text", className)}>
      <BrandIcon className="size-10" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <strong>{t("nav.brand")}</strong>
          <span className={cn("text-xs", inverse ? "text-on-plum-muted" : "text-text-subtle")}>{t("checkin.push.now")}</span>
        </div>
        <p>{t("checkin.push.message")}</p>
      </div>
    </div>
  );
}
