import { cn } from "@/lib/cn";
import { STATUS_ICON, STATUS_SURFACE, type StatusKind } from "./Status";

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
    <div tabIndex={0} role="region" aria-label={label} className={cn("overflow-x-auto rounded-card bg-surface p-3", className)}>
      <div className="flex gap-3">
        <ul aria-label={label} className="grid min-w-week grow grid-cols-7 gap-2">
          {cells.map(({ key, day, status, label: word, time, today }) => {
            const Icon = STATUS_ICON[status];
            return (
              <li
                key={key}
                data-status={status}
                aria-current={today ? "date" : undefined}
                className={cn(
                  "flex min-w-0 flex-col text-sm",
                )}
              >
                <span className="px-2 pb-1 font-bold">{day}</span>
                <div className={cn("flex grow flex-col gap-1 rounded-tile p-2", STATUS_SURFACE[status], today && "rule-grid border-border-strong")}>
                <span className="font-mono font-bold">{time ?? "––:––"}</span>
                <span className="flex items-center gap-1 text-xs font-bold">
                  <Icon aria-hidden="true" className="size-3 shrink-0" />
                  {word}
                </span>
                </div>
              </li>
            );
          })}
        </ul>
        {summary && <p className="grid shrink-0 place-items-center rounded-tile bg-plum p-4 font-mono font-bold text-on-plum">{summary}</p>}
      </div>
    </div>
  );
}
