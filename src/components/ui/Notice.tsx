import { CircleAlert, CircleCheck, Info } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "error" | "success" | "info";

const ICONS = { error: CircleAlert, success: CircleCheck, info: Info } as const;
const ICON_COLOUR: Record<Tone, string> = { error: "text-alert-text", success: "text-ok-text", info: "text-text" };
const BORDER: Record<Tone, string> = { error: "border-alert", success: "border-ok", info: "border-warn-bg" };

/**
 * One-line feedback (DESIGN.md Dashboard, States): a 2px start border, an icon and plain text.
 * error → role="alert", success → role="status", info → a plain note. Never a filled colour box.
 */
export function Notice({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  const Icon = ICONS[tone];
  const role = tone === "error" ? "alert" : tone === "success" ? "status" : undefined;
  return (
    <div role={role} className={cn("flex items-start gap-3 border-s-2 ps-4 text-text", BORDER[tone], className)}>
      <Icon aria-hidden="true" strokeWidth={1.5} className={cn("mt-1 size-4 shrink-0", ICON_COLOUR[tone])} />
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
}
