import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { AddPersonScreen } from "@/components/checkin/AddPersonScreen";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { DEFAULT_LOCALE } from "@/i18n/locales";

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><AddPersonScreen setup={false} /></Suspense>;
}
