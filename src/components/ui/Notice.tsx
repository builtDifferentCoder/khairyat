import { CircleAlert, CircleCheck, Info } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "error" | "success" | "info";

const ICONS = { error: CircleAlert, success: CircleCheck, info: Info } as const;
const ICON_COLOUR: Record<Tone, string> = { error: "text-alert-text", success: "text-ok-text", info: "text-text" };
const SURFACE: Record<Tone, string> = { error: "bg-alert-soft", success: "bg-ok-soft", info: "bg-surface-soft" };

export function Notice({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  const Icon = ICONS[tone];
  const role = tone === "error" ? "alert" : tone === "success" ? "status" : undefined;
  return (
    <div role={role} className={cn("flex items-start gap-3 rounded-control p-4 text-text", SURFACE[tone], className)}>
      <Icon aria-hidden="true" className={cn("mt-1 size-4 shrink-0", ICON_COLOUR[tone])} />
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
}
