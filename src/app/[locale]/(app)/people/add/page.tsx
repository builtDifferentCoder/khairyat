import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { AddPersonScreen } from "@/components/checkin/AddPersonScreen";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { DEFAULT_LOCALE } from "@/i18n/locales";

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="add-person" />}><AddPersonScreen setup={false} /></Suspense>;
}
