"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { signOut } from "@/app/actions/auth";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export function SignOutForm() {
  const t = useTranslations();
  const [state, action, pending] = useActionState<"idle" | "error">(signOut, "idle");
  return (
    <form action={action}>
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="flex min-h-control w-full items-center gap-3 rounded-sm px-3 py-2 text-sm font-semibold text-text-muted hover:bg-bg-subtle hover:text-text disabled:opacity-60"
      >
        {pending ? <LoadingSpinner /> : <LogOut aria-hidden="true" className="size-5" strokeWidth={1.75} />}
        {t("settings.account.signOut")}
      </button>
      {state === "error" && <p role="alert" className="px-3 text-sm text-alert">{t("app.error")}</p>}
    </form>
  );
}
