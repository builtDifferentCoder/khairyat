import { privateData, scrubEvent } from "@/lib/monitoring/scrub";

import { recoverChunk } from "@/lib/notifications/reload";

window.addEventListener("error", event => recoverChunk(event.error ?? event.message));
window.addEventListener("unhandledrejection", event => recoverChunk(event.reason));

let progressTimeout: ReturnType<typeof setTimeout> | undefined;

export function onRouterTransitionStart(url: string) {
  const bar = document.querySelector<HTMLElement>("[data-navigation-progress]");
  const next = new URL(url, location.href);
  if (!bar || bar.dataset.navigationProgress === `${next.pathname}?${next.searchParams}`) return;

  clearTimeout(progressTimeout);
  bar.setAttribute("data-active", "");
  progressTimeout = setTimeout(() => bar.removeAttribute("data-active"), 10_000);
}

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  void import("@sentry/nextjs").then(({ init }) => init({
    dsn, beforeSend: scrubEvent, dataCollection: privateData, sendClientReports: false,
    beforeSendLog: () => null, beforeSendMetric: () => null, beforeSendTransaction: () => null,
    integrations: (defaults) => defaults.filter(({ name }) => ["GlobalHandlers", "BrowserApiErrors"].includes(name)),
  })).catch(() => {});
}
