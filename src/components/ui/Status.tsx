import { Check, Clock, Minus, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type StatusKind = "ok" | "warn" | "alert" | "pending";

export const STATUS_ICON = { ok: Check, warn: Clock, alert: X, pending: Minus };
export const STATUS_SURFACE: Record<StatusKind, string> = {
  ok: "bg-ok-soft text-ok-text",
  warn: "bg-warn-soft text-warn-text",
  alert: "bg-alert-soft text-alert-text",
  pending: "bg-surface-soft text-text",
};

type StatusProps = {
  status: StatusKind;
  label: string;
  time?: string;
  className?: string;
};

export function Status({ status, label, time, className }: StatusProps) {
  const Icon = STATUS_ICON[status];
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-tile px-3 py-1 text-sm font-bold", STATUS_SURFACE[status], className)} data-status={status}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span>{label}</span>
      {time && <span className="font-mono">{time}</span>}
    </span>
  );
}
