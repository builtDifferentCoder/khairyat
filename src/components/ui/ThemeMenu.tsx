"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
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

/** System / Light / Dark. The choice is saved in a cookie and applied before first paint on the next visit. */
export function ThemeMenu({ label, optionLabels, placement }: ThemeMenuProps) {
  const [theme, setTheme] = useState<Theme>("system");

  // The inline <head> script has already set data-theme; read it once mounted.
  useEffect(() => setTheme(currentTheme()), []);

  const Icon = ICONS[theme];
  return (
    <MenuButton
      label={label}
      placement={placement}
      value={theme}
      options={THEMES.map((value) => ({ value, label: optionLabels[value] }))}
      onSelect={(next) => {
        applyTheme(next);
        setTheme(next);
      }}
      trigger={<Icon aria-hidden="true" strokeWidth={1.5} className="size-5" />}
    />
  );
}
