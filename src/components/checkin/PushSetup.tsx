"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { activePushWorker, checkDevice, pushAvailability, pushProblem, pushResponseProblem, vapidBytes, type PushStep } from "@/lib/notifications/push-client";

function subscribe(onChange: () => void) {
  window.addEventListener("focus", onChange);
  return () => window.removeEventListener("focus", onChange);
}

function browserState() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const supported = "Notification" in window && "PushManager" in window && Boolean(navigator.serviceWorker);
  return pushAvailability({ ios, standalone, supported, denied: supported && Notification.permission === "denied" });
}

function recoveryBrowser() {
  const agent = navigator.userAgent;
  if (/Edg/.test(agent)) return "edge";
  if (/Firefox|FxiOS/.test(agent)) return "firefox";
  if (/Chrome|CriOS/.test(agent)) return "chrome";
  return /Safari/.test(agent) ? "safari" : "other";
}

function report(step: PushStep, error: unknown, problem: string) {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  void import("@sentry/nextjs").then(({ captureException }) => {
    captureException(error, { tags: { push_step: step, push_problem: problem } });
  }).catch(() => {});
}

type Problem = ReturnType<typeof pushProblem> | ReturnType<typeof pushResponseProblem> | "ios";
type Status = "idle" | "enabled" | "sent" | Problem;

export function PushSetup({ publicKey, next, settings = false, alternative, onEnabled }: {
  publicKey?: string; next?: string; settings?: boolean; alternative?: ReactNode; onEnabled?: () => void;
}) {
  const t = useTranslations("checkin");
  const browser = useSyncExternalStore<ReturnType<typeof browserState> | "loading">(subscribe, browserState, () => "loading");
  const [status, setStatus] = useState<Status>("idle");
  const [pending, setPending] = useState<"enable" | "test" | null>(null);

  const [device, setDevice] = useState<boolean | null>(null);
  useEffect(() => {
    if (!settings || browser === "loading" || pending) return;
    let revision = 0;
    async function verify() {
      if (document.hidden) return;
      const request = ++revision;
      const active = browser === "available" && Notification.permission === "granted"
        && await checkDevice().catch(() => false);
      if (request !== revision) return;
      setDevice(active);
      if (!active) setStatus(previous => previous === "enabled" || previous === "sent" ? "idle" : previous);
    }
    void verify();
    window.addEventListener("focus", verify);
    document.addEventListener("visibilitychange", verify);
    return () => {
      revision++;
      window.removeEventListener("focus", verify);
      document.removeEventListener("visibilitychange", verify);
    };
  }, [settings, browser, pending]);

  async function submit(mode: "enable" | "test") {
    if (browser === "loading") return;
    if (browser !== "available") { setStatus(browser); return; }
    const key = publicKey;
    if (!key) { setStatus("configuration"); return; }
    setPending(mode);
    setStatus("idle");
    let step: PushStep = "permission";
    try {
      if (mode === "enable" && Notification.permission !== "granted" && await Notification.requestPermission() !== "granted") {
        setStatus("denied");
        return;
      }
      if (mode === "test" && Notification.permission !== "granted") { setStatus("device"); return; }
      step = "worker";
      const registration = await activePushWorker();
      step = "subscribe";
      const applicationServerKey = vapidBytes(key);
      let subscription = await registration.pushManager.getSubscription();
      const send = (device: PushSubscription, method: "POST" | "PUT") => fetch("/api/push/subscriptions", {
        method, signal: AbortSignal.timeout(12_000), headers: { "Content-Type": "application/json" },
        body: JSON.stringify(method === "POST" ? device : { endpoint: device.endpoint }),
      });
      if (mode === "enable") {
        const attachedKey = subscription?.options.applicationServerKey;
        if (subscription && ((subscription.expirationTime && subscription.expirationTime <= Date.now()) ||
          (attachedKey && new Uint8Array(attachedKey).some((byte, index) => byte !== applicationServerKey[index])))) {
          await subscription.unsubscribe();
          subscription = null;
        }
        subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      }
      if (!subscription) { setStatus("device"); return; }
      step = mode === "enable" ? "save" : "test";
      let response = await send(subscription, mode === "enable" ? "POST" : "PUT");
      // Only a provider-confirmed expiry of this account's endpoint permits
      // replacement. Never unsubscribe a device linked to another account.
      if (mode === "test" && response.status === 410) {
        step = "subscribe";
        await subscription.unsubscribe();
        subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
        step = "save";
        response = await send(subscription, "POST");
        if (response.ok) {
          step = "test";
          response = await send(subscription, "PUT");
        }
      }
      if (response.ok) {
        if (settings) setDevice(true);
        if (mode === "enable") onEnabled?.();
        setStatus(mode === "enable" ? "enabled" : "sent");
      } else {
        const problem = pushResponseProblem(response.status);
        report(step, new Error("Push request failed"), problem);
        setStatus(problem);
      }
    } catch (error) {
      const problem = pushProblem(step, error);
      report(step, error, problem);
      setStatus(problem);
    } finally {
      setPending(null);
    }
  }

  if (status === "enabled" && next) return <ButtonLink href={next}>{t("setup.continue")}</ButtonLink>;

  const connected = settings && browser === "available" && device === true;
  const blocked = (!onEnabled && browser === "denied") || status === "denied";
  const ios = status === "ios";
  const success = status === "enabled" || status === "sent";
  const unavailable = browser === "loading" || pending !== null;
  return (
    <div className="flex flex-col gap-3">
      {ios && (
        <Notice tone="info">
          <h2 className="text-xl">{t("push.ios")}</h2>
          <ol className="list-decimal ps-5">
            <li>{t("push.share")}</li>
            <li>{t("push.add")}</li>
            <li>{t("push.open")}</li>
          </ol>
        </Notice>
      )}
      {blocked && (
        <Notice tone="info">
          <h2 className="text-xl">{t("push.denied")}</h2>
          <p>{t(`push.recovery.${recoveryBrowser()}`)}</p>
        </Notice>
      )}
      {success && <Notice tone="success">{t(`push.feedback.${status}`)}</Notice>}
      {status !== "idle" && !success && !ios && !blocked && <Notice tone="error">{t(`push.feedback.${status}`)}</Notice>}
      {connected && status === "idle" && <Notice tone="success">{t("push.feedback.enabled")}</Notice>}
      {settings && device === null ? <div aria-hidden className="skeleton-block min-h-control rounded-control bg-surface-soft" />
        : !connected && <Button onClick={() => submit("enable")} disabled={unavailable}>
        {pending === "enable" ? t("forms.working") : t("push.enable")}
      </Button>}
      {settings && (
        <Button variant="secondary" onClick={() => submit("test")} disabled={unavailable}>
          {pending === "test" ? t("forms.working") : t("push.test")}
        </Button>
      )}
      {!settings && !onEnabled && <p className="text-center text-sm text-text-subtle">{t("push.hint")}</p>}
      {alternative ?? (next && <ButtonLink href={next} variant="secondary">{t("push.later")}</ButtonLink>)}
    </div>
  );
}
