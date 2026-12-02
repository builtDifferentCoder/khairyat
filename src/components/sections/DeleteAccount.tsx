"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { deleteAccount } from "@/app/actions/dashboard";
import { buttonClasses } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import type { FormState } from "@/lib/dashboard/form-state";
import { deleteConfirmed } from "@/lib/dashboard/operations";

type DeleteAction = (state: FormState<"confirm">, formData: FormData) => Promise<FormState<"confirm">>;

/** Typed confirmation: the button stays disabled until the account's email is typed. No modal. */
export function DeleteAccount({ email, action = deleteAccount }: { email: string; action?: DeleteAction }) {
  const t = useTranslations("settings.delete");
  const e = useTranslations("formErrors");
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  const [typed, setTyped] = useState("");
  const matches = deleteConfirmed(typed, email);

  return (
    <form action={formAction} className="flex max-w-text flex-col gap-6">
      <p className="text-text-muted">{t("body")}</p>
      {state.status === "error" && <Notice tone="error">{e(state.problem)}</Notice>}
      <FormField label={t("confirmLabel")} hint={email}>
        {(p) => (
          <Input
            {...p}
            name="confirm"
            type="email"
            dir="ltr"
            autoComplete="off"
            value={typed}
            onChange={(ev) => setTyped(ev.target.value)}
            className="text-start"
          />
        )}
      </FormField>
      <button
        type="submit"
        disabled={!matches || pending}
        className={buttonClasses("danger", "self-start")}
      >
        {t("submit")}
      </button>
    </form>
  );
}
