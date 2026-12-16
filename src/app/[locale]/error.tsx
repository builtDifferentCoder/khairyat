"use client";

import { useEffect } from "react";
import { recoverChunk } from "@/lib/notifications/reload";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => recoverChunk(error), [error]);
  const t = useTranslations("app");
  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col items-start gap-4 px-6 py-12">
      <h1 className="text-app-heading">{t("error")}</h1>
      <Button onClick={reset}>{t("retry")}</Button>
    </main>
  );
}
