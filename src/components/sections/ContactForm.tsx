"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useState, type FormEvent } from "react";
import { addContact, updateContact } from "@/app/actions/dashboard";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import type { FormState } from "@/lib/dashboard/form-state";
import { useRefreshOnSave } from "@/lib/dashboard/use-refresh-on-save";
import type { ContactField } from "@/lib/dashboard/operations";
import { contactSchema, fieldErrors, type FieldErrors } from "@/lib/dashboard/schemas";
import type { Contact } from "@/lib/dashboard/types";

type ContactAction = (state: FormState<ContactField>, formData: FormData) => Promise<FormState<ContactField>>;

type ContactFormProps = {
  parentId: string;
  /** Edit this contact; without it the form adds a new one. */
  contact?: Contact;
  /** Keep the onboarding on step 3 after adding. */
  onboarding?: boolean;
  /** Called after a successful save (closes the inline editor). */
  onDone?: () => void;
  onCancel?: () => void;
  action?: ContactAction;
};

export function ContactForm({ parentId, contact, onboarding = false, onDone, onCancel, action }: ContactFormProps) {
  const t = useTranslations("contactForm");
  const e = useTranslations("formErrors");
  const [state, formAction, pending] = useActionState(action ?? (contact ? updateContact : addContact), {
    status: "idle",
  });
  useRefreshOnSave(state);
  const [clientErrors, setClientErrors] = useState<FieldErrors<ContactField>>({});

  useEffect(() => {
    if (state.status === "saved") onDone?.();
  }, [state, onDone]);

  const errors = { ...(state.status === "invalid" ? state.errors : {}), ...clientErrors };
  const values: Partial<Record<ContactField, string>> = "values" in state ? state.values : {};
  const errorText = (field: ContactField) => (errors[field] ? e(errors[field]) : undefined);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const parsed = contactSchema.safeParse(Object.fromEntries(new FormData(form)));
    const errs: FieldErrors<ContactField> = parsed.success ? {} : fieldErrors(parsed.error);
    setClientErrors(errs);
    if (parsed.success) return;
    event.preventDefault();
    form.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`)?.focus();
  }

  return (
    <form
      key={state.status === "saved" ? `saved-${state.at}` : JSON.stringify(values)}
      noValidate
      action={formAction}
      onSubmit={onSubmit}
      className="flex max-w-text flex-col gap-6"
    >
      {state.status === "error" && <Notice tone="error">{e(state.problem, { max: state.max ?? 0 })}</Notice>}
      <input type="hidden" name="parentId" value={parentId} />
      {contact && <input type="hidden" name="contactId" value={contact.id} />}
      {onboarding && <input type="hidden" name="onboarding" value="1" />}
      <FormField label={t("name")} error={errorText("name")}>
        {(p) => <Input {...p} name="name" autoComplete="off" required defaultValue={values.name ?? contact?.name} />}
      </FormField>
      <FormField label={t("whatsapp")} error={errorText("whatsapp")}>
        {(p) => (
          <Input
            {...p}
            name="whatsapp"
            type="tel"
            dir="ltr"
            inputMode="tel"
            autoComplete="off"
            required
            defaultValue={values.whatsapp ?? contact?.whatsapp_number}
            className="text-start font-mono"
          />
        )}
      </FormField>
      <FormField label={t("email")} hint={t("emailHint")} error={errorText("email")}>
        {(p) => (
          <Input
            {...p}
            name="email"
            type="email"
            dir="ltr"
            autoComplete="off"
            defaultValue={values.email ?? contact?.email ?? ""}
            className="text-start"
          />
        )}
      </FormField>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant={contact ? "primary" : "secondary"} disabled={pending}>
          {contact ? t("save") : t("add")}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            {t("cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}
