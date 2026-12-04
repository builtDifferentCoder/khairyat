"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useState, type FormEvent } from "react";
import { joinWaitlist, type WaitlistState } from "@/app/actions/waitlist";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { fieldErrors, HONEYPOT, PAYER_COUNTRIES, waitlistFields, type FieldErrors } from "@/lib/waitlist-schema";
import { Section } from "./Section";

type WaitlistAction = (state: WaitlistState, formData: FormData) => Promise<WaitlistState>;

/** The waitlist form. `action` is injectable for unit tests; it defaults to the server action. */
export function WaitlistForm({ action = joinWaitlist }: { action?: WaitlistAction }) {
  const t = useTranslations("waitlist");
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});

  const serverErrors = state.status === "invalid" ? state.errors : {};
  const errors = { ...serverErrors, ...clientErrors };
  const values = "values" in state ? state.values : {};
  const notice = state.status === "error" || state.status === "duplicate" ? t(state.status) : null;
  const errorText = (field: keyof FieldErrors) => (errors[field] ? t(`errors.${errors[field]}`) : undefined);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const parsed = waitlistFields.safeParse(Object.fromEntries(new FormData(form)));
    if (parsed.success) {
      setClientErrors({});
      return; // Let the server action run.
    }
    event.preventDefault();
    const errs = fieldErrors(parsed.error);
    setClientErrors(errs);
    form.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`)?.focus();
  }

  return (
    <Section id="waitlist" title={t("title")} band className="grid gap-x-10 md:grid-cols-5" headingClassName="md:col-span-2">
      <p className="mb-6 text-lg md:col-span-2 md:col-start-1">{t("lead")}</p>
      <div className="md:col-span-3 md:col-start-3 md:row-span-2 md:row-start-1">
        {state.status === "success" ? (
          <p role="status" className="flex items-start gap-3 border border-border bg-surface p-6 text-text">
            <CircleCheck aria-hidden="true" strokeWidth={1.5} className="mt-1 size-5 shrink-0 text-ok-text" />
            {t("success")}
          </p>
        ) : (
          <form
            // Re-mount with the submitted values after a failed attempt, so nothing is lost.
            key={JSON.stringify(values)}
            noValidate
            action={formAction}
            onSubmit={onSubmit}
            className="grid gap-5 md:grid-cols-2"
          >
            {notice && (
              <p role="alert" className="flex items-start gap-3 border-s-2 border-alert ps-4 text-text md:col-span-2">
                <CircleAlert aria-hidden="true" strokeWidth={1.5} className="mt-1 size-4 shrink-0 text-alert-text" />
                {notice}
              </p>
            )}
            <FormField label={t("fields.name")} error={errorText("name")}>
              {(p) => <Input {...p} name="name" autoComplete="name" required defaultValue={values.name} />}
            </FormField>
            <FormField label={t("fields.email")} error={errorText("email")}>
              {(p) => (
                <Input {...p} name="email" type="email" autoComplete="email" required defaultValue={values.email} />
              )}
            </FormField>
            <FormField label={t("fields.whatsapp")} error={errorText("whatsapp")}>
              {(p) => (
                <Input
                  {...p}
                  name="whatsapp"
                  type="tel"
                  dir="ltr"
                  autoComplete="tel"
                  inputMode="tel"
                  required
                  defaultValue={values.whatsapp}
                  className="text-start"
                />
              )}
            </FormField>
            <FormField label={t("fields.country")} error={errorText("country")}>
              {(p) => (
                <Select {...p} name="country" defaultValue={values.country ?? ""} required>
                  <option value="" disabled>
                    {t("choose")}
                  </option>
                  {PAYER_COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`countries.${c}`)}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <FormField label={t("fields.city")} error={errorText("city")}>
              {(p) => <Input {...p} name="city" autoComplete="off" required defaultValue={values.city} />}
            </FormField>
            {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
            <div aria-hidden="true" className="absolute -start-full size-1 overflow-hidden">
              <label htmlFor={HONEYPOT}>{t("honeypot")}</label>
              <input id={HONEYPOT} name={HONEYPOT} type="text" tabIndex={-1} autoComplete="off" />
            </div>
            <Button type="submit" variant="brand" className="self-end" disabled={pending}>
              {t("cta")}
            </Button>
          </form>
        )}
      </div>
    </Section>
  );
}
