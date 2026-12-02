import type { Instrumentation } from "next";

export async function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  const [Sentry, { scrubEvent, privateData }] = await Promise.all([import("@sentry/nextjs"), import("@/lib/monitoring/scrub")]);
  Sentry.init({ dsn, beforeSend: scrubEvent, dataCollection: privateData, sendClientReports: false,
    beforeSendLog: () => null, beforeSendMetric: () => null, beforeSendTransaction: () => null,
    integrations: (defaults) => defaults.filter(({ name }) => ["OnUncaughtException", "OnUnhandledRejection"].includes(name)),
  });
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!process.env.SENTRY_DSN) return;
  const { captureRequestError } = await import("@sentry/nextjs");
  captureRequestError(...args);
};
