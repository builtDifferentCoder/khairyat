"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

export type SegmentOption<T extends string> = { value: T; label: string };

type SegmentedControlProps<T extends string> = {
  /** Accessible name for the group. */
  label: string;
  options: ReadonlyArray<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  /** Id of helper text that describes the choice. */
  describedBy?: string;
  className?: string;
};

const NAV_KEYS = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];

/** A single-choice toggle with mono labels (radio group semantics with arrow-key navigation). */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  describedBy,
  className,
}: SegmentedControlProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!NAV_KEYS.includes(event.key)) return;
    event.preventDefault();
    const last = options.length - 1;
    // In RTL, ArrowLeft moves forward.
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forwardKey = rtl ? "ArrowLeft" : "ArrowRight";
    const backKey = rtl ? "ArrowRight" : "ArrowLeft";
    let next = index;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else if (event.key === forwardKey || event.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (event.key === backKey || event.key === "ArrowUp") next = index === 0 ? last : index - 1;
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-describedby={describedBy}
      className={cn("inline-flex w-fit gap-1 rounded-sm border border-border-strong bg-surface p-1", className)}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(
              "min-w-16 rounded-sm px-4 py-2 font-mono text-sm font-medium transition-colors duration-base ease-standard",
              selected ? "bg-primary-soft text-primary" : "text-text-muted hover:text-text",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
