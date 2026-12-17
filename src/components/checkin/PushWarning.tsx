"use client";

import { useTranslations } from "next-intl";
import { checkDevice } from "@/lib/notifications/push-client";
import { useEffect, useState, useSyncExternalStore } from "react";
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

export function PushWarning({ registered, test }: { registered: boolean; test: boolean }) {
  const t = useTranslations("checkin.push");
  const enabled = useSyncExternalStore(subscribe, allowed, () => registered);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!registered || !enabled || test) return;
    let current = true;
    const verify = () => {
      if (!document.hidden) void checkDevice().then(ok => { if (current) setMissing(!ok); }).catch(() => {});
    };
    verify();
    const unsubscribe = subscribe(verify);
    return () => { current = false; unsubscribe(); };
  }, [registered, enabled, test]);
  if (registered && enabled && !missing) return null;
  return (
    <TextLink href="/setup/notifications?from=today" className="flex min-h-control items-center rounded-input bg-warn-soft px-3 text-warn-text">
      {t("banner")}
    </TextLink>
  );
}
