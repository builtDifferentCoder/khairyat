import type { Metadata } from "next";
import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import { FoundationHeader } from "@/components/sections/FoundationHeader";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import messages from "../../../../messages/en.json";

export const metadata: Metadata = { title: messages.admin.title, robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  setRequestLocale(DEFAULT_LOCALE);
  return <><FoundationHeader />{children}</>;
}
