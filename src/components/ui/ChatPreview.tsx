import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { SunIllustration } from "./SunIllustration";

const incoming = "max-w-full self-start rounded-button rounded-es-tail bg-surface-soft p-3 text-sm leading-preview";

export function ChatPreview({ className, decorative = false }: { className?: string; decorative?: boolean }) {
  const t = useTranslations("how.chat");
  return (
    <figure aria-hidden={decorative || undefined} className={cn("relative mx-auto h-hero-art-mobile w-full max-w-hero-art-column lg:h-hero-art", className)}>
      <SunIllustration className="absolute end-0 top-5 w-full max-w-hero-sun-mobile lg:end-hero-sun-end lg:max-w-hero-sun" />
      <div className="phone-frame absolute top-10 flex h-hero-phone-height w-hero-phone max-w-full flex-col gap-space-10px rounded-block border-frame bg-surface px-space-14px py-space-18px lg:start-auto lg:end-hero-phone-end lg:top-hero-phone-top">
        <p className="border-b border-border pb-2 text-center font-display text-sm font-extrabold">{t("header")}</p>
        <p className={incoming}>{t("incoming")}</p>
        <div className="flex gap-sun-cut">
          <span className="flex-1 rounded-tile bg-ok-soft p-2 text-center text-caption font-bold leading-preview text-ok-text">{t("ok")}</span>
          <span className="flex-1 rounded-tile bg-alert-soft p-2 text-center text-caption font-bold leading-preview text-alert-text">{t("help")}</span>
        </div>
        <p className="self-end rounded-button rounded-ee-tail bg-coral px-space-14px py-space-10px text-sm font-bold leading-preview text-on-bright">{t("outgoing")}</p>
        <p className={incoming}>{t("thanks")}</p>
      </div>
      <div className="absolute bottom-0 start-0 flex w-hero-notification max-w-full items-center gap-3 rounded-notification border border-notification-border bg-plum px-space-18px py-4 leading-preview text-on-plum shadow-notification lg:bottom-5">
        <span className="grid size-hero-notification-icon shrink-0 place-items-center rounded-input bg-ok text-on-bright">
          <Check aria-hidden="true" className="size-6" />
        </span>
        <div>
          <p className="text-md font-bold">{t("notification")}</p>
          <p className="text-caption text-on-plum-muted">{t("notificationTime", { time: "09:12" })}</p>
        </div>
      </div>
    </figure>
  );
}
