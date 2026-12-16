"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { clearPendingTab } from "./AppViewport";

function dismiss() {
  clearPendingTab();
  window.dispatchEvent(new Event("khairyat:dismiss"));
  document.querySelectorAll<HTMLDialogElement>("[data-app-shell] dialog[open]").forEach(panel => panel.close());
  document.querySelector("[data-app-content]")?.removeAttribute("inert");
  for (const element of [document.body, document.documentElement]) {
    if (element.style.overflow === "hidden") element.style.removeProperty("overflow");
  }
}

export function PushNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("app");
  const [updated, setUpdated] = useState(false);
  useEffect(() => {
    window.dispatchEvent(new Event("khairyat:dismiss"));
  }, [pathname]);
  useEffect(() => {
    const worker = navigator.serviceWorker;
    const message = (event: MessageEvent) => {
      if (event.origin && event.origin !== location.origin) return;
      const data = event.data;
      if (data?.type !== "navigate" || typeof data.url !== "string" || !URL.canParse(data.url, location.origin)) return;
      const url = new URL(data.url, location.origin);
      if (url.origin !== location.origin || url.pathname.startsWith("//")) return;
      dismiss();
      router.push(url.pathname + url.search + url.hash);
      event.ports[0]?.postMessage("routed");
    };
    const resume = () => {
      if (document.visibilityState !== "visible" || !document.querySelector("[data-app-shell]")) return;
      dismiss();
      router.refresh();
    };
    // First installation also claims the page. Only reload on replacement.
    let previous = worker?.controller;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const upgrade = () => {
      const replacing = previous && previous !== worker.controller;
      previous = worker.controller;
      if (!replacing || timer) return;
      setUpdated(true);
      timer = setTimeout(() => location.reload(), 1200);
    };
    worker?.addEventListener("message", message);
    worker?.addEventListener("controllerchange", upgrade);
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      worker?.removeEventListener("message", message);
      worker?.removeEventListener("controllerchange", upgrade);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [router]);
  return updated ? <div role="status" className="fixed inset-x-0 top-4 z-50 mx-auto w-fit rounded-card bg-surface px-4 py-2 font-bold text-text border border-border">{t("updated")}</div> : null;
}
