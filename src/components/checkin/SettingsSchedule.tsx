"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import type { Profile } from "@/lib/checkin/types";
import { ScheduleForm } from "./ScheduleForm";

function timeAfter(time: string, minutes: number) {
  const [hour, minute] = time.split(":").map(Number);
  const total = (hour * 60 + minute + minutes) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function SettingsSchedule({ profile }: { profile: Profile }) {
  const t = useTranslations("checkin");
  const [open, setOpen] = useState(false);
  const zone = profile.timezone.split("/").at(-1)?.replaceAll("_", " ") || profile.timezone;
  const rows = [
    { label: t("setup.zone"), hint: t("setup.zoneHint"), value: zone },
    { label: t("setup.ask"), value: profile.checkin_time.slice(0, 5) },
    { label: t("setup.alert"), value: t("settings.minutesValue", { minutes: profile.alert_after_minutes }) },
    { label: t("settings.remindAt"), value: timeAfter(profile.checkin_time, profile.reminder_after_minutes) },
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
