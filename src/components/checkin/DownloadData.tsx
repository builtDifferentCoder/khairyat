"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function DownloadData() {
  const t = useTranslations("checkin.settings");
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");
  async function download() {
    setStatus("pending");
    try {
      const response = await fetch("/api/account/export", { cache: "no-store", redirect: "error" });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error();
      const href = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = href;
      a.download = "khairyat-data.json";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(href), 30000);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }
  return <>
    <Button variant="secondary" pending={status === "pending"} disabled={status === "pending"} onClick={download}>
      {t("download")}
    </Button>
    {status === "error" && <Notice tone="error">{t("downloadError")}</Notice>}
  </>;
}
