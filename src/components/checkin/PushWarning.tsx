"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { TextLink } from "@/components/ui/TextLink";

function subscribe(onChange: () => void) {
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}

function allowed() {
  return "Notification" in window && Notification.permission === "granted";
}

export function PushWarning({ registered }: { registered: boolean }) {
  const t = useTranslations("checkin.push");
  const enabled = useSyncExternalStore(subscribe, allowed, () => registered);
  if (registered && enabled) return null;
  return (
    <TextLink href="/setup/notifications?from=today" className="flex min-h-control items-center rounded-input bg-warn-soft px-3 text-warn-text">
      {t("banner")}
    </TextLink>
  );
}
