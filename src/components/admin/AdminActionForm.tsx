"use client";

import { useTranslations } from "next-intl";
import { useActionState, type ReactNode } from "react";
import type { AdminResult } from "@/app/actions/admin";
import { Button, type ButtonVariant } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function AdminActionForm({ action, label, accessibleLabel, variant, children, submitDisabled = false }: {
  action: (state: AdminResult, form: FormData) => Promise<AdminResult>;
  label: string;
  accessibleLabel?: string;
  variant?: ButtonVariant;
  children?: ReactNode;
  submitDisabled?: boolean;
}) {
  const t = useTranslations("admin.forms");
  const [state, submit, pending] = useActionState<AdminResult, FormData>(action, { status: "idle" });
  return (
    <form action={submit} className="flex min-w-0 flex-col items-start gap-2">
      {children}
      <Button type="submit" variant={variant} disabled={pending || submitDisabled} aria-label={accessibleLabel}>
        {pending ? t("pending") : label}
      </Button>
      {state.status !== "idle" && <Notice tone={state.status === "saved" ? "success" : "error"}>{t(state.status)}</Notice>}
    </form>
  );
}
