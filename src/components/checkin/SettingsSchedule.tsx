"use client";

import { useTranslations } from "next-intl";
import { lazy, Suspense, useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import type { Profile } from "@/lib/checkin/types";
import { usePickerMode } from "./PickerField";
import type { SchedulePickerName } from "./ScheduleForm";

const ScheduleForm = lazy(async () => ({ default: (await import("./ScheduleForm")).ScheduleForm }));

export function SettingsSchedule({ profile, zone, alertTime, reminderTime }: {
  profile: Profile; zone: string; alertTime: string; reminderTime: string;
}) {
  const t = useTranslations("checkin");
  const ready = usePickerMode() !== "hydrating";
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState<SchedulePickerName | null>(null);
  const lastTrigger = useRef<HTMLButtonElement>(null);
  const minutes = profile.alert_after_minutes;
  const rows = [
    { field: "timezone", label: t("setup.zone"), value: zone },
    { field: "ask", label: t("setup.ask"), value: profile.checkin_time.slice(0, 5) },
    {
      field: "alert", label: t("setup.alert"),
      hint: t("settings.alertHint", { time: alertTime }),
      value: minutes % 60 === 0 ? t("settings.hoursValue", { hours: minutes / 60 }) : t("settings.minutesValue", { minutes }),
    },
    { field: "reminder", label: t("settings.remindAt"), value: reminderTime },
  ] as const;
  return (
    <Card className="px-4 py-1">
      <div hidden={open} className="divide-y divide-border">
        {rows.map((row) => (
          <button key={row.field} type="button" className="flex min-h-control w-full items-center justify-between gap-3 py-3 text-start"
            data-primary-action={row.field === "timezone" || undefined}
            aria-expanded={open && picker === row.field} aria-controls="settings-schedule-editor"
            disabled={!ready} onClick={(event) => {
              lastTrigger.current = event.currentTarget;
              setOpen(true);
              setPicker(row.field);
            }}>
            <span className="min-w-0">
              <strong>{row.label}</strong>
              {"hint" in row && <span className="block text-sm text-text-muted">{row.hint}</span>}
            </span>
            <span className="min-w-0 rounded-tile bg-surface-soft px-3 py-2 text-sm font-bold tabular">{row.value}</span>
          </button>
        ))}
      </div>
      <div id="settings-schedule-editor" hidden={!open} className="py-4">
        {open && <Suspense fallback={<div aria-busy="true" className="grid gap-3">
          <p role="status" className="text-sm text-text-muted">{t("forms.working")}</p>
          <div aria-hidden="true" className="skeleton-block h-control rounded-input bg-surface-soft" />
          <div aria-hidden="true" className="skeleton-block h-control rounded-input bg-surface-soft" />
        </div>}><ScheduleForm profile={profile} activePicker={picker} onPickerChange={setPicker} onCancel={() => {
          setOpen(false);
          setPicker(null);
          window.requestAnimationFrame(() => lastTrigger.current?.focus());
        }} /></Suspense>}
      </div>
    </Card>
  );
}
