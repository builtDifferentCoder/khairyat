"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

const noSubscription = () => () => {};
function browserState() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
  if (ios && !standalone) return "ios";
  if (!("Notification" in window) || !("PushManager" in window) || !navigator.serviceWorker) return "unsupported";
  return Notification.permission === "denied" ? "denied" : "available";
}

function vapidBytes(key: string) {
  const encoded = key.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")), (char) => char.charCodeAt(0));
}

export function PushSetup({ publicKey, next, hasPush }: { publicKey?: string; next: string; hasPush: boolean }) {
  const t = useTranslations("checkin");
  const browser = useSyncExternalStore(noSubscription, browserState, () => "loading");
  const [status, setStatus] = useState<"idle" | "working" | "denied" | "error" | "complete">("idle");
  const [showInstructions, setShowInstructions] = useState(false);

  useEffect(() => {
    if (browser === "available" && publicKey) void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, [browser, publicKey]);

  async function enable() {
    if (browser !== "available" || !publicKey) {
      setShowInstructions(true);
      return;
    }
    setStatus("working");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setStatus("denied"); return; }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const active = registration.active ? registration : await navigator.serviceWorker.ready;
      const subscription = (await active.pushManager.getSubscription()) ?? await active.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: vapidBytes(publicKey),
      });
      const saved = await fetch("/api/push/subscriptions", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(subscription),
      });
      setStatus(saved.ok ? "complete" : "error");
    } catch {
      setStatus("error");
    }
  }

  if (status === "complete" || (hasPush && browser === "available" && Notification.permission === "granted")) {
    return <ButtonLink href={next}>{t("setup.continue")}</ButtonLink>;
  }

  const blocked = browser === "denied" || status === "denied";
  return (
    <div className="flex flex-col gap-3">
      {((showInstructions && browser === "ios") || blocked) && (
        <Notice tone="info">
          {browser === "ios" ? (
            <>
              <h2 className="text-xl">{t("push.ios")}</h2>
              <ol className="list-decimal ps-5">
                <li>{t("push.share")}</li>
                <li>{t("push.add")}</li>
                <li>{t("push.open")}</li>
              </ol>
            </>
          ) : (
            <>
              <h2 className="text-xl">{t("push.denied")}</h2>
              <p>{t("push.recover")}</p>
            </>
          )}
        </Notice>
      )}
      {showInstructions && browser === "unsupported" && <Notice tone="info">{t("push.unsupported")}</Notice>}
      {(status === "error" || (showInstructions && browser === "available" && !publicKey)) &&
        <Notice tone="error">{t("forms.unavailable")}</Notice>}
      <Button onClick={enable} disabled={status === "working" || browser === "loading"}>
        {status === "working" ? t("forms.working") : t("push.enable")}
      </Button>
      <p className="text-center text-sm text-text-subtle">{t("push.hint")}</p>
      <ButtonLink href={next} variant="secondary">{t("push.later")}</ButtonLink>
    </div>
  );
}
