"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useActionState, useState, type FormEvent } from "react";
import { joinWaitlist, type WaitlistState } from "@/app/actions/waitlist";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  fieldErrors,
  HONEYPOT,
  PAYER_COUNTRIES,
  SUCCESS_MESSAGE,
  waitlistFields,
  type FieldErrors,
} from "@/lib/waitlist-schema";

type WaitlistAction = (state: WaitlistState, formData: FormData) => Promise<WaitlistState>;

/** The waitlist form. `action` is injectable for unit tests; it defaults to the server action. */
export function WaitlistForm({ action = joinWaitlist }: { action?: WaitlistAction }) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});

  const serverErrors = state.status === "invalid" ? state.errors : {};
  const errors = { ...serverErrors, ...clientErrors };
  const values = "values" in state ? state.values : {};
  const notice = state.status === "error" || state.status === "duplicate" ? state.message : null;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const parsed = waitlistFields.safeParse(data);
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
    <section id="waitlist" aria-labelledby="waitlist-heading" className="py-16 md:py-24">
      <Container>
        <h2 id="waitlist-heading" className="text-3xl md:text-4xl">
          Join the waitlist
        </h2>
        <div className="mt-8 max-w-text">
          {state.status === "success" ? (
            <p role="status" className="flex items-start gap-3 rounded-md bg-green-50 p-6 text-ink-900">
              <CircleCheck aria-hidden="true" strokeWidth={1.5} className="mt-1 size-6 shrink-0 text-status-ok" />
              {SUCCESS_MESSAGE}
            </p>
          ) : (
            <form
              // Re-mount with the submitted values after a failed attempt, so nothing is lost.
              key={JSON.stringify(values)}
              noValidate
              action={formAction}
              onSubmit={onSubmit}
              className="flex flex-col gap-6"
            >
              {notice && (
                <p role="alert" className="flex items-start gap-3 rounded-md bg-marigold-100 p-4 text-ink-900">
                  <CircleAlert aria-hidden="true" strokeWidth={1.5} className="mt-1 size-4 shrink-0" />
                  {notice}
                </p>
              )}
              <FormField label="Your name" error={errors.name}>
                {(p) => <Input {...p} name="name" autoComplete="name" required defaultValue={values.name} />}
              </FormField>
              <FormField label="Your email" error={errors.email}>
                {(p) => (
                  <Input {...p} name="email" type="email" autoComplete="email" required defaultValue={values.email} />
                )}
              </FormField>
              <FormField label="Your WhatsApp number" error={errors.whatsapp}>
                {(p) => (
                  <Input
                    {...p}
                    name="whatsapp"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    required
                    defaultValue={values.whatsapp}
                  />
                )}
              </FormField>
              <FormField label="Where do you live?" error={errors.country}>
                {(p) => (
                  <Select {...p} name="country" defaultValue={values.country ?? ""} required>
                    <option value="" disabled>
                      {/* TODO(copy): placeholder option text not in docs/content.md */}
                      Choose one
                    </option>
                    {PAYER_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>
              <FormField label="Where does your parent live?" hint="City" error={errors.city}>
                {(p) => <Input {...p} name="city" autoComplete="off" required defaultValue={values.city} />}
              </FormField>
              {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
              <div aria-hidden="true" className="absolute -left-full size-1 overflow-hidden">
                <label htmlFor={HONEYPOT}>Company</label>
                <input id={HONEYPOT} name={HONEYPOT} type="text" tabIndex={-1} autoComplete="off" />
              </div>
              <Button type="submit" className="self-start" disabled={pending}>
                Join the waitlist
              </Button>
            </form>
          )}
        </div>
      </Container>
    </section>
  );
}
