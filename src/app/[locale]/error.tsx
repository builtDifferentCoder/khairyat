"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations("app");
  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col items-start gap-4 px-6 py-12">
      <h1 className="text-app-heading">{t("error")}</h1>
      <Button onClick={reset}>{t("retry")}</Button>
    </main>
  );
}
