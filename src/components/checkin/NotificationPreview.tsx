import { getTranslations } from "next-intl/server";
import { SunIllustration } from "@/components/ui/SunIllustration";
import { cn } from "@/lib/cn";

export async function NotificationPreview({ className }: { className?: string }) {
  const t = await getTranslations();
  return (
    <div className={cn("flex min-w-0 items-start gap-3 rounded-notification bg-surface p-4 text-sm text-text", className)}>
      <span className="grid size-10 shrink-0 place-items-center rounded-tile bg-plum">
        <SunIllustration className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <strong>{t("nav.brand")}</strong>
          <span className="text-xs text-text-subtle">{t("checkin.push.now")}</span>
        </div>
        <p>{t("checkin.push.message")}</p>
      </div>
    </div>
  );
}
