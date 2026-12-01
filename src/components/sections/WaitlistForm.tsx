"use client";

import { CircleCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { fieldErrors, PAYER_COUNTRIES, waitlistFields, type FieldErrors } from "@/lib/waitlist-schema";

export const SUCCESS_MESSAGE =
  "You’re on the list. We’ll message you on WhatsApp when Khairiyat opens in your area.";

export function WaitlistForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [done, setDone] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = waitlistFields.safeParse(data);
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      setErrors(errs);
      const first = Object.keys(errs)[0];
      event.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setErrors({});
    setDone(true);
  }

  return (
    <section id="waitlist" aria-labelledby="waitlist-heading" className="py-16 md:py-24">
      <Container>
        <h2 id="waitlist-heading" className="text-3xl md:text-4xl">
          Join the waitlist
        </h2>
        <div className="mt-8 max-w-text" aria-live="polite">
          {done ? (
            <p role="status" className="flex items-start gap-3 rounded-md bg-green-50 p-6 text-ink-900">
              <CircleCheck aria-hidden="true" strokeWidth={1.5} className="mt-1 size-6 shrink-0 text-status-ok" />
              {SUCCESS_MESSAGE}
            </p>
          ) : (
            <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
              <FormField label="Your name" error={errors.name}>
                {(p) => <Input {...p} name="name" autoComplete="name" required />}
              </FormField>
              <FormField label="Your email" error={errors.email}>
                {(p) => <Input {...p} name="email" type="email" autoComplete="email" required />}
              </FormField>
              <FormField label="Your WhatsApp number" error={errors.whatsapp}>
                {(p) => <Input {...p} name="whatsapp" type="tel" autoComplete="tel" inputMode="tel" required />}
              </FormField>
              <FormField label="Where do you live?" error={errors.country}>
                {(p) => (
                  <Select {...p} name="country" defaultValue="" required>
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
                {(p) => <Input {...p} name="city" autoComplete="off" required />}
              </FormField>
              <Button type="submit" className="self-start">
                Join the waitlist
              </Button>
            </form>
          )}
        </div>
      </Container>
    </section>
  );
}
