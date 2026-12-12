"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState, useSyncExternalStore } from "react";
import { saveSchedule, type Result } from "@/app/actions/checkin";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import type { Profile } from "@/lib/checkin/types";
import { scheduleFields } from "@/lib/checkin/validation";
import { ActionNotice } from "./ActionNotice";

const subscribe = () => () => {};
const detect = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const options = ["UTC", ...Intl.supportedValuesOf("timeZone")];

function timePlus(value: string, minutes: number) {
  if (!/^\d\d:\d\d$/.test(value) || !Number.isFinite(minutes)) return null;
  const [hour, minute] = value.split(":").map(Number);
  const result = (hour * 60 + minute + minutes) % (24 * 60);
  return `${String(Math.floor(result / 60)).padStart(2, "0")}:${String(result % 60).padStart(2, "0")}`;
}

export function ScheduleForm({ profile, setup }: { profile?: Profile; setup?: boolean }) {
  const t = useTranslations("checkin");
  const detected = useSyncExternalStore(subscribe, detect, () => "UTC");
  const [selectedZone, setZone] = useState(profile?.timezone);
  const zone = selectedZone ?? detected;
  const [time, setTime] = useState(profile?.checkin_time.slice(0, 5) ?? "09:00");
  const [alert, setAlert] = useState(profile?.alert_after_minutes ?? 120);
  const [reminder, setReminder] = useState(profile?.reminder_after_minutes ?? 75);
  const [clientInvalid, setClientInvalid] = useState(false);
  const [state, action, pending] = useActionState<Result, FormData>(saveSchedule, { status: "idle" });
  const alertTime = timePlus(time, alert);
  const reminderTime = timePlus(time, reminder);
  const city = zone.split("/").at(-1)?.replaceAll("_", " ") || "UTC";

  return (
    <form action={action} className="flex flex-col gap-4"
      onSubmit={(event) => {
        const valid = scheduleFields.safeParse(Object.fromEntries(new FormData(event.currentTarget))).success;
        setClientInvalid(!valid);
        if (!valid) event.preventDefault();
      }}>
      {setup && <input type="hidden" name="step" value="setup" />}
      <FormField label={t("setup.zone")} hint={t("setup.zoneHint")}>
        {(field) => <Input {...field} name="timezone" list="khairyat-timezones" required value={zone} onChange={(event) => setZone(event.target.value)} />}
      </FormField>
      <datalist id="khairyat-timezones">{options.map((name) => <option key={name} value={name} />)}</datalist>
      <FormField label={t("setup.name")}>
        {(field) => <Input {...field} name="display_name" required maxLength={80} autoComplete="name" defaultValue={profile?.display_name} />}
      </FormField>
      <FormField label={t("setup.ask")}>
        {(field) => <Input {...field} type="time" name="checkin_time" required value={time} onChange={(event) => setTime(event.target.value)} />}
      </FormField>
      <FormField label={t("setup.alert")} hint={t("setup.minutes")}>
        {(field) => <Input {...field} type="number" name="alert_after_minutes" min={2} max={1440} required
          value={Number.isNaN(alert) ? "" : alert} onChange={(event) => setAlert(event.target.valueAsNumber)} />}
      </FormField>
      <FormField label={t("setup.remind")} hint={reminderTime ? `${t("settings.remindAt")} ${reminderTime}` : t("setup.minutes")}>
        {(field) => <Input {...field} type="number" name="reminder_after_minutes" min={1} max={1439} required
          value={Number.isNaN(reminder) ? "" : reminder} onChange={(event) => setReminder(event.target.valueAsNumber)} />}
      </FormField>
      {alertTime && <p className="rounded-card bg-bg-warm p-4 text-text-muted">{t("setup.preview", { time, zone: city, alert: alertTime })}</p>}
      <ActionNotice status={clientInvalid ? "invalid" : state.status} />
      <Button type="submit" disabled={pending}>{pending ? t("forms.working") : setup ? t("setup.continue") : t("settings.save")}</Button>
    </form>
  );
}
