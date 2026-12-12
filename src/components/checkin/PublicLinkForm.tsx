"use client";

import { useTranslations } from "next-intl";
import { useActionState, type ReactNode } from "react";
import type { LinkResult } from "@/app/actions/alerts";
import { Button, type ButtonVariant } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function PublicLinkForm({ action, label, variant, decline, children }: {
  action: (state: LinkResult, form: FormData) => Promise<LinkResult>;
  label: string;
  variant?: ButtonVariant;
  decline?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations();
  const [state, submit, pending] = useActionState<LinkResult, FormData>(action, { status: "idle" });
  if (state.status === "declined") return <Notice tone="info">{t("alerts.invite.declined")}</Notice>;
  return (
    <form action={submit} className="flex flex-col gap-3">
      {state.status === "error" && <Notice tone="error">{t("app.error")}</Notice>}
      <Button type="submit" name="operation" value="accepted" className="py-4" variant={variant} disabled={pending}>
        {pending ? t("checkin.forms.working") : label}
      </Button>
      {decline && <Button type="submit" name="operation" value="declined" className="py-4" variant="surface" disabled={pending}>
        {t("alerts.invite.decline")}
      </Button>}
      {children}
    </form>
  );
}
