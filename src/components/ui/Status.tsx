import { Check, Clock, Minus, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type StatusKind = "ok" | "warn" | "alert" | "pending";

export const STATUS_ICON = { ok: Check, warn: Clock, alert: X, pending: Minus };
const STATUS_COLOUR = {
  ok: "text-ok-text",
  warn: "text-current",
  alert: "text-alert-text",
  pending: "text-current",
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
    <span className={cn("inline-flex items-center gap-2 text-sm font-bold", className)} data-status={status}>
      <Icon aria-hidden="true" className={cn("size-4 shrink-0", STATUS_COLOUR[status])} />
      <span>{label}</span>
      {time && <span className="font-mono">{time}</span>}
    </span>
  );
}
