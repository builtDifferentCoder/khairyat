import { cn } from "@/lib/cn";
import { STATUS_ICON, type StatusKind } from "./Status";

export type WeekCell = {
  key: string;
  day: string;
  status: StatusKind;
  label: string;
  time?: string | null;
  today?: boolean;
};

type WeekGridTableProps = {
  cells: ReadonlyArray<WeekCell>;
  summary?: string;
  label?: string;
  className?: string;
};

export function WeekGridTable({ cells, summary, label, className }: WeekGridTableProps) {
  return (
    <div tabIndex={0} role="region" aria-label={label} className={cn("overflow-x-auto rule-grid border-border-strong bg-surface", className)}>
      <div className="flex">
        <ul aria-label={label} className="grid min-w-week grow grid-cols-7">
          {cells.map(({ key, day, status, label: word, time, today }) => {
            const Icon = STATUS_ICON[status];
            return (
              <li
                key={key}
                data-status={status}
                aria-current={today ? "date" : undefined}
                className={cn(
                  "flex min-w-24 flex-col border-e-2 border-border-strong p-3 text-sm last:border-e-0",
                  status === "alert" ? "bg-alert text-text-on-color" : today && "bg-indigo text-text-on-color",
                )}
              >
                <span className="font-bold">{day}</span>
                <span className="mt-2 font-mono font-bold">{time ?? "––:––"}</span>
                <span className={cn("flex items-center gap-1 text-xs font-bold", status === "ok" && !today && "text-ok-text")}>
                  <Icon aria-hidden="true" className="size-3 shrink-0" />
                  {word}
                </span>
              </li>
            );
          })}
        </ul>
        {summary && <p className="grid shrink-0 place-items-center border-s-2 border-border-strong bg-ink p-4 font-mono font-bold text-text-on-color">{summary}</p>}
      </div>
    </div>
  );
}
