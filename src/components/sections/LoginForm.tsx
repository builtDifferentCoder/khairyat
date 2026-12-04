"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useActionState, useState, type FormEvent, type ReactNode } from "react";
import { sendMagicLink } from "@/app/actions/auth";
import { Button, buttonClasses } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { textLinkClasses } from "@/components/ui/TextLink";
import { Link } from "@/i18n/navigation";
import type { LoginUrlError } from "@/lib/auth/redirects";
import type { LoginState } from "@/lib/dashboard/form-state";
import { loginSchema } from "@/lib/dashboard/schemas";

type LoginAction = (state: LoginState, formData: FormData) => Promise<LoginState>;

type LoginFormProps = {
  /** Injectable for unit tests; defaults to the server action. */
  action?: LoginAction;
  notices?: ReactNode;
};

const mono = (chunks: ReactNode) => <span className="font-mono">{chunks}</span>;

/** "Continue with Google" first, then the email magic link (DESIGN.md Dashboard, /login). */
export function LoginForm({ action = sendMagicLink, notices }: LoginFormProps) {
  const t = useTranslations("login");
  const [result, formAction, pending] = useActionState(action, { status: "idle" });
  const [clientInvalid, setClientInvalid] = useState(false);
  // "Use a different email" dismisses the last result; the next submit brings a new one.
  const [dismissed, setDismissed] = useState<LoginState | null>(null);
  const state: LoginState = result === dismissed ? { status: "idle" } : result;

  if (state.status === "sent") {
    return (
      <div role="status" className="flex flex-col items-start gap-4 rule-block border-border-strong bg-surface p-6">
        <h1 className="text-block">{t("sent.title")}</h1>
        <p className="text-text-muted">{t.rich("sent.body", { email: state.email, mono })}</p>
        <Button variant="secondary" onClick={() => setDismissed(result)}>
          {t("sent.again")}
        </Button>
      </div>
    );
  }

  const invalid = clientInvalid || state.status === "invalid";
  const problem = state.status === "error" ? state.problem : null;
  const email = "email" in state ? state.email : "";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const parsed = loginSchema.safeParse({ email: new FormData(event.currentTarget).get("email") });
    setClientInvalid(!parsed.success);
    if (!parsed.success) {
      event.preventDefault();
      event.currentTarget.querySelector<HTMLInputElement>('[name="email"]')?.focus();
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-page-mobile md:text-ack-done">{t("title")}</h1>
      <p>{t("lead")}</p>
      {notices}
      {/* A plain link (not <Link>): it works before JavaScript loads, and must never be prefetched,
          because visiting /auth/google starts the Google sign-in. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/auth/google" className={buttonClasses("secondary", "w-full py-4 text-lg")}>
        <Image src="/google.svg" alt="" width={20} height={20} unoptimized />
        {t("google")}
      </a>
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-0 border-t-2 flex-1 border-border-strong" />
        <span className="text-sm text-text-muted">{t("or")}</span>
        <span className="h-0 border-t-2 flex-1 border-border-strong" />
      </div>
      <form key={email} noValidate action={formAction} onSubmit={onSubmit} className="flex flex-col gap-6">
        {problem && <Notice tone="error">{t(`errors.${problem}`)}</Notice>}
        <FormField label={t("email")} error={invalid ? t("errors.email") : undefined}>
          {(p) => (
            <Input {...p} name="email" type="email" autoComplete="email" required defaultValue={email} dir="ltr" className="text-start" />
          )}
        </FormField>
        <Button type="submit" className="w-full py-4 text-lg" disabled={pending}>
          {t("submit")}
        </Button>
      </form>
      <p className="text-sm text-text-muted">
        {t.rich("smallPrint", {
          terms: (chunks) => (
            <Link href="/terms" className={textLinkClasses}>
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link href="/privacy" className={textLinkClasses}>
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}

/** Messages passed in the URL: a failed sign-in link, sign-in not set up, or the account was deleted. */
export function LoginNotices({ urlError, deleted }: { urlError: LoginUrlError | null; deleted: boolean }) {
  const t = useTranslations("login");
  if (!urlError && !deleted) return null;
  return (
    <div className="flex flex-col gap-4">
      {deleted && <Notice tone="success">{t("deleted")}</Notice>}
      {urlError && <Notice tone="error">{t(`errors.${urlError}`)}</Notice>}
    </div>
  );
}
