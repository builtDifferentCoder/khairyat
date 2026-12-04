"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState, type FormEvent } from "react";
import { addParent, updateParent } from "@/app/actions/dashboard";
import { Button, ButtonLink } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/cn";
import type { FormState } from "@/lib/dashboard/form-state";
import { useRefreshOnSave } from "@/lib/dashboard/use-refresh-on-save";
import type { ParentField } from "@/lib/dashboard/operations";
import {
  DEFAULT_CHECKIN_TIME,
  DEFAULT_TIMEZONE,
  DEFAULT_TIMINGS,
  fieldErrors,
  MAX_MINUTES,
  MIN_MINUTES,
  PARENT_LANGUAGES,
  parentSchema,
  timingErrors,
  timingsSchema,
  TIMEZONES,
  type FieldErrors,
} from "@/lib/dashboard/schemas";
import type { Parent } from "@/lib/dashboard/types";

type ParentAction = (state: FormState<ParentField>, formData: FormData) => Promise<FormState<ParentField>>;

type ParentFormProps = {
  /** Edit an existing parent (with timings), or add a new one. */
  parent?: Parent;
  submitLabel: string;
  backLabel?: string;
  /** Injectable for unit tests; defaults to the matching server action. */
  action?: ParentAction;
};

const TIMINGS = ["reminder_after_min", "alert_after_min", "backup_after_min"] as const;
const TIMING_LABELS = { reminder_after_min: "reminder", alert_after_min: "alert", backup_after_min: "backup" } as const;

/** Validates in the browser first for instant feedback; the server checks everything again. */
function validate(form: HTMLFormElement, withTimings: boolean): FieldErrors<ParentField> {
  const data = Object.fromEntries(new FormData(form));
  const parsed = parentSchema.safeParse(data);
  const errors: FieldErrors<ParentField> = parsed.success ? {} : fieldErrors(parsed.error);
  if (withTimings) {
    const timings = timingsSchema.safeParse(data);
    Object.assign(errors, timings.success ? timingErrors(timings.data) : fieldErrors(timings.error));
  }
  return errors;
}

/** Onboarding step 2 and the parent section in Settings. */
export function ParentForm({ parent, submitLabel, backLabel, action }: ParentFormProps) {
  const t = useTranslations("parentForm");
  const e = useTranslations("formErrors");
  const editing = Boolean(parent);
  const [state, formAction, pending] = useActionState(action ?? (editing ? updateParent : addParent), {
    status: "idle",
  });
  useRefreshOnSave(state);
  const [clientErrors, setClientErrors] = useState<FieldErrors<ParentField>>({});

  const errors = { ...(state.status === "invalid" ? state.errors : {}), ...clientErrors };
  const values: Partial<Record<ParentField, string>> = "values" in state ? state.values : {};
  const value = (field: ParentField, fallback: string | number | undefined) =>
    values[field] ?? (fallback === undefined ? undefined : String(fallback));
  const errorText = (field: ParentField) => (errors[field] ? e(errors[field]) : undefined);
  const language = value("language", parent?.language ?? "ur");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const errs = validate(form, editing);
    setClientErrors(errs);
    if (Object.keys(errs).length === 0) return;
    event.preventDefault();
    form.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`)?.focus();
  }

  return (
    <form
      // Re-mount after each result so defaults show the submitted values (or the saved ones).
      key={state.status === "saved" ? `saved-${state.at}` : JSON.stringify(values)}
      noValidate
      action={formAction}
      onSubmit={onSubmit}
      className={cn("grid gap-5 md:grid-cols-2", editing && "lg:grid-cols-3")}
    >
      {state.status === "error" && (
        <Notice tone="error" className="md:col-span-full">{e(state.problem, { max: state.max ?? 0 })}</Notice>
      )}
      {parent && <input type="hidden" name="parentId" value={parent.id} />}
      <FormField label={t("name")} hint={editing ? undefined : t("nameHint")} error={errorText("name")}>
        {(p) => <Input {...p} name="name" autoComplete="off" required defaultValue={value("name", parent?.name)} />}
      </FormField>
      <FormField label={t("whatsapp")} hint={editing ? undefined : t("whatsappHint")} error={errorText("whatsapp")}>
        {(p) => (
          <Input
            {...p}
            name="whatsapp"
            type="tel"
            dir="ltr"
            inputMode="tel"
            autoComplete="off"
            required
            defaultValue={value("whatsapp", parent?.whatsapp_number)}
            className="text-start font-mono"
          />
        )}
      </FormField>
      {editing ? (
        <FormField label={t("language")} error={errorText("language")}>
          {(p) => (
            <Select {...p} name="language" defaultValue={language}>
              {PARENT_LANGUAGES.map((code) => <option key={code} value={code}>{t(`languages.${code}`)}</option>)}
            </Select>
          )}
        </FormField>
      ) : <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-md font-medium text-text">{t("language")}</legend>
        <div className="inline-flex w-fit rule-grid border-border-strong bg-surface">
          {PARENT_LANGUAGES.map((code) => (
            <label
              key={code}
              className="flex min-h-control min-w-16 cursor-pointer items-center justify-center px-4 py-2 text-sm font-medium text-text-muted has-checked:bg-ink has-checked:text-text-on-color has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-current has-focus-visible:outline-solid"
            >
              <input type="radio" name="language" value={code} defaultChecked={language === code} className="sr-only" />
              {t(`languages.${code}`)}
            </label>
          ))}
        </div>
      </fieldset>}
      <FormField label={t("timezone")} error={errorText("timezone")}>
        {(p) => (
          <Select {...p} name="timezone" defaultValue={value("timezone", parent?.timezone ?? DEFAULT_TIMEZONE)}>
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </Select>
        )}
      </FormField>
      <FormField label={t("checkinTime")} hint={t("checkinHint")} error={errorText("checkin_time")}>
        {(p) => (
          <Input
            {...p}
            name="checkin_time"
            type="time"
            required
            dir="ltr"
            defaultValue={value("checkin_time", parent?.checkin_time ?? DEFAULT_CHECKIN_TIME)}
            className="w-fit text-start font-mono tabular"
          />
        )}
      </FormField>
      {parent &&
        TIMINGS.map((field) => (
          <FormField key={field} label={t(TIMING_LABELS[field])} hint={t("minutesHint")} error={errorText(field)}>
            {(p) => (
              <Input
                {...p}
                name={field}
                type="number"
                inputMode="numeric"
                min={MIN_MINUTES}
                max={MAX_MINUTES}
                step={1}
                required
                dir="ltr"
                defaultValue={value(field, parent[field] ?? DEFAULT_TIMINGS[field])}
                className="text-start font-mono tabular"
              />
            )}
          </FormField>
        ))}
      <div className="flex flex-wrap items-center gap-4 md:col-span-full">
        {backLabel && <ButtonLink href="/dashboard?setup=plan" variant="secondary">{backLabel}</ButtonLink>}
        <Button type="submit" disabled={pending}>{submitLabel}</Button>
        {state.status === "saved" && editing && <Notice tone="success">{t("saved")}</Notice>}
      </div>
    </form>
  );
}
