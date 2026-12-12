import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** A small tinted chip (radius.sm, sentence case). Never a pill eyebrow above a headline. */
const tones = {
  neutral: "bg-surface-soft text-action-text",
  success: "bg-ok-soft text-ok-text",
  warning: "bg-warn-soft text-warn-text",
  error: "bg-alert-soft text-alert-text",
} as const;

export function Badge({ className, tone = "neutral", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-1 text-sm font-bold",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
