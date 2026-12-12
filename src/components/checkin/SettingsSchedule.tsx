"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import type { Profile } from "@/lib/checkin/types";
import { ScheduleForm } from "./ScheduleForm";

export function SettingsSchedule({ profile, zone, alertTime, reminderTime }: {
  profile: Profile; zone: string; alertTime: string; reminderTime: string;
}) {
  const t = useTranslations("checkin");
  const [open, setOpen] = useState(false);
  const minutes = profile.alert_after_minutes;
  const rows = [
    { label: t("setup.zone"), hint: t("setup.zoneHint"), value: zone },
    { label: t("setup.ask"), value: profile.checkin_time.slice(0, 5) },
    {
      label: t("setup.alert"),
      hint: t("settings.alertHint", { time: alertTime }),
      value: minutes % 60 === 0 ? t("settings.hoursValue", { hours: minutes / 60 }) : t("settings.minutesValue", { minutes }),
    },
    { label: t("settings.remindAt"), value: reminderTime },
  ];
  return (
    <Card className="divide-y divide-border px-4 py-1">
      {rows.map(({ label, hint, value }) => (
        <button key={label} type="button" className="flex min-h-control w-full items-center justify-between gap-3 py-3 text-start"
          aria-expanded={open} aria-controls="settings-schedule-editor" onClick={() => setOpen(!open)}>
          <span className="min-w-0">
            <strong>{label}</strong>
            {hint && <span className="block text-sm text-text-muted">{hint}</span>}
          </span>
          <span className="min-w-0 rounded-tile bg-surface-soft px-3 py-2 text-sm font-bold tabular">{value}</span>
        </button>
      ))}
      <div id="settings-schedule-editor" hidden={!open} className="py-4">
        {open && <ScheduleForm profile={profile} />}
      </div>
    </Card>
  );
}
