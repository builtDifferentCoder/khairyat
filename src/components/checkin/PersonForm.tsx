"use client";

import { ContactRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useState, useSyncExternalStore } from "react";
import { addPerson, type Result } from "@/app/actions/checkin";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { personFields } from "@/lib/checkin/validation";
import { ActionNotice } from "./ActionNotice";

type ContactPicker = { select(fields: string[], options: { multiple: boolean }): Promise<{ name?: string[]; email?: string[] }[]> };
const subscribe = () => () => {};
function picker() {
  return (navigator as Navigator & { contacts?: ContactPicker }).contacts;
}

export function PersonForm({ setup = false }: { setup?: boolean }) {
  const t = useTranslations("checkin");
  const [state, action, pending] = useActionState<Result, FormData>(addPerson, { status: "idle" });
  const showPicker = useSyncExternalStore(subscribe, () => Boolean(picker()), () => false);
  const [invalid, setInvalid] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  async function pickContact() {
    try {
      const [selected] = await picker()?.select(["name", "email"], { multiple: false }) ?? [];
      if (selected?.name?.[0]) setName(selected.name[0]);
      if (selected?.email?.[0]) setEmail(selected.email[0]);
    } catch {
      // Returning from the chooser leaves the editable fields available.
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4 md:flex-none">
      {showPicker && (
        <>
          <Button variant="secondary" onClick={pickContact}><ContactRound className="size-5" aria-hidden="true" />{t("people.pick")}</Button>
          <p className="text-center text-sm text-text-subtle">{t("people.type")}</p>
        </>
      )}
      <form action={action} className="flex flex-1 flex-col gap-4 md:flex-none"
        onSubmit={(event) => {
          const valid = personFields.safeParse(Object.fromEntries(new FormData(event.currentTarget))).success;
          setInvalid(!valid);
          if (!valid) event.preventDefault();
        }}>
        {setup && <input type="hidden" name="step" value="setup" />}
        <FormField label={t("people.name")}>
          {(field) => <Input {...field} name="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />}
        </FormField>
        <FormField label={t("people.email")}>
          {(field) => <Input {...field} name="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />}
        </FormField>
        <FormField label={t("people.relationship")}>
          {(field) => <Input {...field} name="relationship" maxLength={80} />}
        </FormField>
        <p className="text-sm text-text-muted">{name.trim() ? t("people.inviteHint", { name: name.trim() }) : t("people.genericInviteHint")}</p>
        <ActionNotice action="invite" status={invalid ? "invalid" : state.status} />
        <Button type="submit" className="mt-auto md:mt-0" disabled={pending}>{pending ? t("forms.working") : t("people.send")}</Button>
      </form>
    </div>
  );
}
