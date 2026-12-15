import { Suspense } from "react";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { AccountPage } from "@/components/sections/AccountPage";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { requireApp } from "@/lib/checkin/session";
import { ownerAccount } from "@/lib/auth/owner";

async function Setup() {
  const app = await requireApp();
  if (!app.session.user.google || await ownerAccount()) redirect("/today");
  return <AccountPage mode="google" name={app.session.user.name} />;
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="setup-time" />}><Setup /></Suspense>;
}
