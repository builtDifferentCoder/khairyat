"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { signOut } from "@/app/actions/auth";
import { buttonClasses } from "@/components/ui/Button";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export function SignOutForm({ outlined = false }: { outlined?: boolean }) {
  const t = useTranslations();
  const [state, action, pending] = useActionState<"idle" | "error">(signOut, "idle");
  return (
    <form action={action}>
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className={outlined ? buttonClasses("secondary") : "flex min-h-control w-full items-center gap-3 px-3 py-2 text-sm font-semibold text-alert-text hover:bg-bg-subtle disabled:opacity-60"}
      >
        {pending ? <LoadingSpinner /> : <LogOut aria-hidden="true" className="size-5" strokeWidth={1.75} />}
        {t("settings.account.signOut")}
      </button>
      {state === "error" && <p role="alert" className="px-3 text-sm text-alert-text">{t("app.error")}</p>}
    </form>
  );
}
