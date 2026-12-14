import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { AppFrame } from "@/components/checkin/AppFrame";
import { DEFAULT_LOCALE } from "@/i18n/locales";

export default function Layout({ children }: { children: ReactNode }) {
  setRequestLocale(DEFAULT_LOCALE);
  return <AppFrame>{children}</AppFrame>;
}
