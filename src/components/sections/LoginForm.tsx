"use client";

import { useTranslations } from "next-intl";
import { Notice } from "@/components/ui/Notice";
import type { LoginUrlError } from "@/lib/auth/redirects";

export function LoginNotices({ urlError, deleted }: { urlError: LoginUrlError | null; deleted: boolean }) {
  const t = useTranslations("login");
  if (!urlError && !deleted) return null;
  return (
    <div className="flex flex-col gap-4">
      {deleted && <Notice tone="success">{t("deleted")}</Notice>}
      {urlError && <Notice tone="error">{t(`errors.${urlError}`)}</Notice>}
    </div>
  );
}
