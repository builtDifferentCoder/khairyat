import { setRequestLocale } from "next-intl/server";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { AccountPage } from "@/components/sections/AccountPage";

export const metadata = { robots: { index: false, follow: false } };

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <AccountPage mode="recover" />;
}
