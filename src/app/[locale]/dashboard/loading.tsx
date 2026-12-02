"use client";

import { useTranslations } from "next-intl";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export default function DashboardLoading() {
  const t = useTranslations("app");
  return (
    <div role="status" className="flex min-h-28 items-center justify-center gap-3 text-text-muted">
      <LoadingSpinner className="text-primary" />
      {t("loading")}
    </div>
  );
}
