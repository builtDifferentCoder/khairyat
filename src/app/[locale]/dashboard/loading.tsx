"use client";

import { useTranslations } from "next-intl";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export default function DashboardLoading() {
  const t = useTranslations("app");
  return (
    <main className="grid min-h-28 flex-1 place-items-center">
      <div role="status" className="flex">
        <LoadingSpinner className="text-action-text" />
        <span className="sr-only">{t("loading")}</span>
      </div>
    </main>
  );
}
