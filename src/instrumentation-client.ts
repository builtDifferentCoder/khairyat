import { init } from "@sentry/nextjs";
import { privateData, scrubEvent } from "@/lib/monitoring/scrub";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) init({
  dsn, beforeSend: scrubEvent, dataCollection: privateData, sendClientReports: false,
  beforeSendLog: () => null, beforeSendMetric: () => null, beforeSendTransaction: () => null,
  integrations: (defaults) => defaults.filter(({ name }) => ["GlobalHandlers", "BrowserApiErrors"].includes(name)),
});
