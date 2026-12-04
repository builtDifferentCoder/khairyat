"use client";

import { Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { ENABLED_LOCALES, localeConfig } from "@/i18n/locales";
import { usePathname, useRouter } from "@/i18n/navigation";
import { LOCALE_COOKIE } from "@/i18n/routing";
import { MenuButton } from "./MenuButton";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Lists only enabled (fully translated) locales; each name is shown in its own script. */
export function LanguageMenu({ label, placement, compact = false }: { label: string; placement?: "down" | "up"; compact?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("nav.languageNames");
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();

  return (
    <MenuButton
      // Include the visible code (EN/UR) in the name so speech users can say what they see.
      label={`${label} ${localeConfig(locale).short}`}
      placement={placement}
      value={locale}
      options={ENABLED_LOCALES.map((l) => ({ value: l.code, label: t(l.code) }))}
      onSelect={(next) => {
        document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
        startTransition(() => router.replace(pathname, { locale: next }));
      }}
      trigger={
        <>
          <Globe aria-hidden="true" strokeWidth={1.5} className="size-5" />
          {!compact && <span className="font-mono text-sm">{localeConfig(locale).short}</span>}
        </>
      }
    />
  );
}
