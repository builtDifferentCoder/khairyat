"use client";

import { recoverChunk } from "@/lib/notifications/reload";
import { captureException } from "@sentry/nextjs";
import { createTranslator } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import messages from "../../messages/en.json";
import "./globals.css";

const t = createTranslator({ locale: "en", messages, namespace: "app" });

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { recoverChunk(error); if (process.env.NEXT_PUBLIC_SENTRY_DSN) captureException(error); }, [error]);
  return (
    <html lang="en" data-theme="system">
      <body>
        <main className="mx-auto flex max-w-text flex-col items-start gap-4 px-4 py-12">
          <h1 className="text-3xl">{t("error")}</h1>
          <Button onClick={reset}>{t("retry")}</Button>
        </main>
      </body>
    </html>
  );
}
