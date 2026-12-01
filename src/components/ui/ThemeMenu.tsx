"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { applyTheme, currentTheme, THEMES, type Theme } from "@/lib/theme";
import { MenuButton } from "./MenuButton";

type ThemeMenuProps = {
  /** "Appearance" */
  label: string;
  /** Labels for System / Light / Dark, in the current language. */
  optionLabels: Record<Theme, string>;
  placement?: "down" | "up";
};

const ICONS = { system: Monitor, light: Sun, dark: Moon } as const;

/** Watches <html data-theme>, so every ThemeMenu on the page (nav and footer) stays in sync. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/** System / Light / Dark. The choice is saved in a cookie and applied before first paint on the next visit. */
export function ThemeMenu({ label, optionLabels, placement }: ThemeMenuProps) {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "system" as Theme);
  const Icon = ICONS[theme];

  return (
    <MenuButton
      label={label}
      placement={placement}
      value={theme}
      options={THEMES.map((value) => ({ value, label: optionLabels[value] }))}
      onSelect={applyTheme}
      trigger={<Icon aria-hidden="true" strokeWidth={1.5} className="size-5" />}
    />
  );
}
