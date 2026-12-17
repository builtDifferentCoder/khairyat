"use client";

import { Eye, EyeOff, KeyRound } from "lucide-react";
import Image from "next/image";
import Script from "next/script";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { checkUsername, submitAccount } from "@/app/actions/accounts";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Link } from "@/i18n/navigation";
import { usernameField, type Mode, type Outcome, type Problem } from "@/lib/auth/account";

// Full navigation starts OAuth without prefetching the route.
const googleHref = "/auth/google";

type Success = Extract<Outcome, { next: string }>;

function KeyCard({ result, settings }: { result: Success; settings: boolean }) {
  const t = useTranslations("login.account");
  const heading = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const [confirmation, setConfirmation] = useState("");
  const [copy, setCopy] = useState<"copy" | "copied" | "manual">("copy");
  const key = result.key!;
  const file = [t("file", { username: result.username! }), key, t("use")].join("\n");
  const ready = confirmation.trim().toUpperCase() === key.slice(-4);
  const Heading = settings ? "h2" : "h1";
  return <section data-key-card={!settings || undefined} className="flex min-w-0 flex-1 flex-col gap-4">
    <span className="grid size-16 place-items-center rounded-control bg-sun text-on-bright"><KeyRound className="size-8" aria-hidden /></span>
    <Heading ref={heading} tabIndex={-1} className="text-app-heading">{t("save")}</Heading>
    <p className="text-text-muted">{t("instructions")}</p>
    <p data-recovery-key dir="ltr" className="select-all rounded-card border-2 border-dashed border-border-strong bg-surface p-4 text-center font-mono text-xl font-bold">{key}</p>
    <div className="flex flex-wrap gap-2">
      <a data-primary-action href={"data:text/plain;charset=utf-8," + encodeURIComponent(file)} download="khairyat-recovery-key.txt"
        className={buttonClasses("secondary", "flex-1 whitespace-nowrap")}>{t("download")}</a>
      <Button variant="secondary" className="flex-1" onClick={async () => {
        try { await navigator.clipboard.writeText(key); setCopy("copied"); } catch { setCopy("manual"); }
      }}>{t(copy)}</Button>
    </div>
    <label className="grid gap-2 font-bold">{t("confirm")}
      <Input autoComplete="off" maxLength={4} value={confirmation} onChange={e => setConfirmation(e.target.value)}
        className="text-center uppercase" />
    </label>
    <Button disabled={!ready} className="mt-auto py-4" onClick={() => { if (ready) window.location.replace(result.next); }}>{t("saved")}</Button>
    <p className="text-center text-sm text-text-muted">{t("warning")}</p>
  </section>;
}

function Username({ check }: { check: boolean }) {
  const t = useTranslations("login.account");
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<Awaited<ReturnType<typeof checkUsername>> | "checking">("checking");
  useEffect(() => {
    if (!check || !usernameField.safeParse(value).success) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const result = await checkUsername(value);
        if (active) setStatus(result);
      } catch { if (active) setStatus("unavailable"); }
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [value, check]);
  const hint = !value ? "format" : value.includes("@") ? "emailUsername" : !usernameField.safeParse(value).success ? "invalid" : status;
  return <div className="grid gap-1">
    <label className="grid gap-1 font-bold">{t("username")}
      <Input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={80} aria-invalid={check && (hint === "invalid" || hint === "emailUsername" || hint === "taken")}
        aria-describedby={check ? "username-status" : undefined}
        onChange={e => { setValue(e.target.value); setStatus("checking"); }}
        className="py-3 font-normal" />
    </label>
    {check && <span id="username-status" role="status" className={hint === "emailUsername" || hint === "invalid" || hint === "taken" ? "text-sm font-bold text-alert-text" : hint === "available" ? "text-sm font-bold text-ok-text" : "text-sm text-text-muted"}>{t(hint)}</span>}
  </div>;
}

type ChallengeApi = { render(node: HTMLElement, options: { sitekey: string; size: string }): string; remove(id: string): void };
function Challenge({ siteKey }: { siteKey: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const api = (window as Window & { turnstile?: ChallengeApi }).turnstile;
    if (!ready || !ref.current || !api) return;
    const id = api.render(ref.current, { sitekey: siteKey, size: "compact" });
    return () => api.remove(id);
  }, [ready, siteKey]);
  return <>
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setReady(true)} />
    <div ref={ref} />
  </>;
}

export function AccountForm({ mode, name, notices, brand }: { mode: Mode; name?: string; notices?: ReactNode; brand?: ReactNode }) {
  const t = useTranslations("login.account");
  const login = useTranslations("login");
  const passwordId = useId();
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Problem>();
  const [challenge, setChallenge] = useState<string>();
  const [result, setResult] = useState<Success>();
  const settings = mode === "rotate" || mode === "add";
  const creating = mode === "signup" || mode === "google";
  const existing = mode === "login" || mode === "rotate";
  const entry = mode === "signup" || mode === "login";
  const action = mode === "signup" ? "create" : mode === "login" ? "signin" : mode === "google" ? "continue" : mode;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    if (creating && !usernameField.safeParse(form.get("username")).success) {
      setError(undefined);
      event.currentTarget.querySelector<HTMLInputElement>('input[name="username"]')?.focus();
      return;
    }
    form.set("zone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    form.set("mode", mode);
    setPending(true);
    setError(undefined);
    setChallenge(undefined);
    try {
      const response = await submitAccount(form);
      if ("problem" in response) {
        setError(response.problem);
        setChallenge(response.siteKey);
      } else if (response.key) setResult(response);
      else { window.location.replace(response.next); return; }
    } catch { setError("unavailable"); }
    setPending(false);
  }
  if (result) return <KeyCard result={result} settings={settings} />;
  return <>{brand}<form method="post" onSubmit={submit} className={settings ? "flex flex-col gap-3" : "flex flex-1 flex-col gap-4"}>
    {!settings && <h1 className="text-app-heading">{t(mode)}</h1>}
    {notices}
    {entry && <>
      <a href={googleHref} className={buttonClasses("surface", "border-2 border-border py-4")}>
        <Image src="/google.svg" width={20} height={20} alt="" unoptimized />{login("google")}
      </a>
      <div className="flex items-center gap-3 text-sm text-text-muted"><span className="flex-1 border-t border-border" />{login("or")}<span className="flex-1 border-t border-border" /></div>
    </>}
    {creating && <div className="grid gap-1">
      <label className="grid gap-1 font-bold">{t("name")}
        <Input name="name" autoComplete="name" defaultValue={name} required maxLength={80} className="py-3 font-normal" />
      </label>
      <span className="text-sm text-text-muted">{t("hint")}</span>
    </div>}
    {!settings && <Username check={creating} />}
    {mode === "recover" && <label className="grid gap-1 font-bold">{t("recovery")}
      <Input name="recovery" autoComplete="off" required maxLength={40} spellCheck={false} className="py-3 font-normal" />
    </label>}
    {mode !== "google" && <div className="grid gap-1">
      <label htmlFor={passwordId} className="font-bold">{t(mode === "rotate" ? "current" : mode === "recover" ? "new" : "password")}</label>
      <div className="flex items-stretch rounded-input rule-control border-border-strong bg-surface">
        <input id={passwordId} name="password" type={visible ? "text" : "password"} required minLength={existing ? 1 : 10}
          autoCapitalize="none" spellCheck={false} autoComplete={existing ? "current-password" : "new-password"} className="min-h-control min-w-0 flex-1 rounded-input bg-surface ps-4 pe-1 py-3 text-md font-normal text-text focus-visible:outline-coral" />
        <button type="button" className="app-button grid w-control shrink-0 cursor-pointer place-items-center rounded-control"
          aria-label={t(visible ? "hidePassword" : "showPassword")} aria-controls={passwordId} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        </button>
      </div>
      {!existing && <span className="text-sm text-text-muted">{t("length")}</span>}
    </div>}
    {mode === "login" && <Link href="/recover" className="app-button inline-flex min-h-control items-center font-bold text-action-text">{t("forgot")}</Link>}
    {error && <p role="alert" className="text-sm font-bold text-alert-text">{t(error)}</p>}
    {challenge && <Challenge siteKey={challenge} />}
    <div className={settings ? "grid" : "mt-auto grid gap-3 pt-3"}>
      <Button type="submit" pending={pending} className="py-4 text-lg">{t(action)}</Button>
      {entry && <p className="text-center">{t(creating ? "already" : "join")}{" "}
        <Link href={creating ? "/login" : "/signup"} className="app-button inline-flex min-h-control items-center font-bold text-action-text">{t(creating ? "signin" : "signup")}</Link>
      </p>}
      {mode === "recover" && <Link href="/login" className="app-button inline-flex min-h-control items-center justify-center font-bold text-action-text">{t("signin")}</Link>}
    </div>
  </form></>;
}
