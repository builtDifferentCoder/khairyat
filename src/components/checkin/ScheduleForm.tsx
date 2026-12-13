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
import { PickerField } from "./PickerField";
import { TimeChoices, ZoneChoices } from "./PickerChoices";

const subscribe = () => () => {};
const detect = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export type SchedulePickerName = "timezone" | "ask" | "alert" | "reminder";

function clockTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

const askOptions = Array.from({ length: 24 * 4 }, (_, index) => {
  const value = clockTime(index * 15);
  return { value, label: value };
});

const quarterHours = Array.from({ length: 24 * 4 }, (_, index) => (index + 1) * 15);

function timePlus(value: string, minutes: number) {
  if (!/^\d\d:\d\d$/.test(value) || !Number.isFinite(minutes)) return null;
  const [hour, minute] = value.split(":").map(Number);
  return clockTime((hour * 60 + minute + minutes) % (24 * 60));
}

export function ScheduleForm({ profile, setup, activePicker, onPickerChange, onCancel }: {
  profile?: Profile;
  setup?: boolean;
  activePicker?: SchedulePickerName | null;
  onPickerChange?: (picker: SchedulePickerName | null) => void;
  onCancel?: () => void;
}) {
  const t = useTranslations("checkin");
  const detected = useSyncExternalStore(subscribe, detect, () => "UTC");
  const [selectedZone, setZone] = useState(profile?.timezone);
  const zone = selectedZone ?? detected;
  const [localPicker, setLocalPicker] = useState<SchedulePickerName | null>(null);
  const picker = onPickerChange ? activePicker : localPicker;
  const setPicker = onPickerChange ?? setLocalPicker;
  const [time, setTime] = useState(profile?.checkin_time.slice(0, 5) ?? "09:00");
  const [alert, setAlert] = useState(profile?.alert_after_minutes ?? 120);
  const [reminder, setReminder] = useState(profile?.reminder_after_minutes ?? 75);
  const [clientInvalid, setClientInvalid] = useState(false);
  const [state, action, pending] = useActionState<Result, FormData>(saveSchedule, { status: "idle" });
  const alertTime = timePlus(time, alert);
  const reminderTime = timePlus(time, reminder);
  const city = zone.split("/").at(-1)?.replaceAll("_", " ") || "UTC";
  const zoneTitle = t("setup.zone");
  const askTitle = t("setup.ask");
  const [hour, minute] = time.split(":").map(Number);
  const nearest = clockTime(Math.min(95, Math.round((hour * 60 + minute) / 15)) * 15);

  function after(minutes: number) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours && rest) return t("pickers.afterHoursMinutes", { hours, minutes: rest });
    if (hours) return t("pickers.afterHours", { hours });
    return t("pickers.afterMinutes", { minutes: rest });
  }

  const delays = [
    { name: "alert", title: t("setup.alert"), value: alert, set: setAlert,
      choices: quarterHours.filter((delay) => delay > reminder), hint: undefined },
    { name: "reminder", title: t("setup.remind"), value: reminder, set: setReminder,
      choices: quarterHours.filter((delay) => delay < alert), hint: reminderTime ? `${t("settings.remindAt")} ${reminderTime}` : undefined },
  ] as const;

  return (
    <form action={action} className="flex flex-col gap-4"
      onSubmit={(event) => {
        const valid = scheduleFields.safeParse(Object.fromEntries(new FormData(event.currentTarget))).success;
        setClientInvalid(!valid);
        if (!valid) event.preventDefault();
      }}>
      {setup && <input type="hidden" name="step" value="setup" />}
      <input type="hidden" name="timezone" value={zone} />
      <input type="hidden" name="checkin_time" value={time} />
      <input type="hidden" name="alert_after_minutes" value={alert} />
      <input type="hidden" name="reminder_after_minutes" value={reminder} />
      <PickerField label={zoneTitle} display={zone === detected ? t("pickers.detectedValue", { city }) : city}
        open={picker === "timezone"} onOpen={() => setPicker("timezone")} onClose={() => setPicker(null)}>
        {(close) => <ZoneChoices title={zoneTitle} value={zone} detected={detected} onSave={setZone} onClose={close} />}
      </PickerField>
      <FormField label={t("setup.name")}>
        {(field) => <Input {...field} name="display_name" required maxLength={80} autoComplete="name" defaultValue={profile?.display_name} />}
      </FormField>
      <PickerField label={askTitle} display={time} open={picker === "ask"} onOpen={() => setPicker("ask")} onClose={() => setPicker(null)}>
        {(close) => <TimeChoices title={askTitle} options={askOptions} value={time} initial={nearest} clock onSave={setTime} onClose={close} />}
      </PickerField>
      {delays.map(({ name, title, value, set, choices, hint }) => (
        <PickerField key={name} label={title} display={after(value)} hint={hint} open={picker === name}
          onOpen={() => setPicker(name)} onClose={() => setPicker(null)}>
          {(close) => <TimeChoices title={title} value={String(value)} onSave={(selection) => set(Number(selection))}
            onClose={close} options={[...new Set([...choices, value])].sort((a, b) => a - b)
              .map((delay) => ({ value: String(delay), label: after(delay) }))} />}
        </PickerField>
      ))}
      {alertTime && <p className="rounded-card bg-bg-warm p-4 text-text-muted">{t("setup.preview", { time, zone: city, alert: alertTime })}</p>}
      <ActionNotice action="schedule" status={clientInvalid ? "invalid" : state.status} />
      <Button type="submit" disabled={pending}>{pending ? t("forms.working") : setup ? t("setup.continue") : t("settings.save")}</Button>
      {onCancel && <Button type="button" variant="secondary" onClick={onCancel}>{t("pickers.closeEditor")}</Button>}
    </form>
  );
}
