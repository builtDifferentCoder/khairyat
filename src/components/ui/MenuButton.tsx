"use client";

import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type MenuOption<T extends string> = {
  value: T;
  label: string;
  /** e.g. "ur" so each language name is announced in its own language. */
  lang?: string;
  dir?: "ltr" | "rtl";
};

type MenuButtonProps<T extends string> = {
  /** Accessible name of the button and the menu, e.g. "Appearance". */
  label: string;
  /** What the button shows (icon and/or short text). */
  trigger: ReactNode;
  options: ReadonlyArray<MenuOption<T>>;
  value: T;
  onSelect: (value: T) => void;
  /** Open the popover upwards (used in the footer). */
  placement?: "down" | "up";
  className?: string;
};

/** A small popover menu with single-choice items (menuitemradio), fully keyboard operable. */
export function MenuButton<T extends string>({
  label,
  trigger,
  options,
  value,
  onSelect,
  placement = "down",
  className,
}: MenuButtonProps<T>) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const selected = Math.max(
      0,
      options.findIndex((o) => o.value === value),
    );
    itemRefs.current[selected]?.focus();
    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, options, value]);

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = itemRefs.current.filter(Boolean) as HTMLButtonElement[];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const last = items.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: index === last ? 0 : index + 1,
      ArrowUp: index <= 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      items[moves[event.key]]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      close(false);
    }
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex h-control min-w-control items-center justify-center gap-2 rounded-sm px-2 text-sm font-medium text-text hover:bg-bg-subtle"
      >
        {trigger}
      </button>
      {open && (
        <div
          id={`${id}-menu`}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className={cn(
            "absolute end-0 z-10 flex min-w-28 flex-col rounded-md border border-border bg-surface-raised p-1 shadow-popover",
            placement === "down" ? "top-full mt-1" : "bottom-full mb-1",
          )}
        >
          {options.map((option, i) => {
            const checked = option.value === value;
            return (
              <button
                key={option.value}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                tabIndex={-1}
                lang={option.lang}
                dir={option.dir}
                onClick={() => {
                  onSelect(option.value);
                  close();
                }}
                className={cn(
                  "flex h-control items-center justify-between gap-4 rounded-sm px-3 text-start text-md text-text hover:bg-bg-subtle focus-visible:bg-bg-subtle",
                  checked && "font-semibold",
                )}
              >
                {option.label}
                {checked && <Check aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
