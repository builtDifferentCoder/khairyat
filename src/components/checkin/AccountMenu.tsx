"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/actions/auth";
import { Link } from "@/i18n/navigation";

export function AccountMenu({ name, username, sidebar = false }: { sidebar?: boolean; name: string; username: string }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const firstName = name.trim().split(/\s+/)[0];
  const avatar = <span aria-hidden className="grid size-control shrink-0 place-items-center rounded-full bg-sun font-display text-xl font-heavy text-on-bright">{Array.from(name)[0]?.toUpperCase()}</span>;
  const item = "app-button flex w-full min-h-control items-center rounded-control px-3 text-start font-bold hover:bg-bg-warm";
  useEffect(() => {
    if (!open) return;
    const content = document.querySelector<HTMLElement>("[data-app-content]");
    if (content) content.inert = true;
    const resize = () => { if (!trigger.current?.getClientRects().length) setOpen(false); };
    const dismiss = () => setOpen(false);
    window.addEventListener("khairyat:dismiss", dismiss);
    window.addEventListener("resize", resize);
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      if (content) content.inert = false;
      window.removeEventListener("khairyat:dismiss", dismiss);
      window.removeEventListener("resize", resize);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  function close() { setOpen(false); trigger.current?.focus(); }
  return <div className="relative" ref={root} onKeyDown={e => {
    if (e.key === "Escape") close();
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      if (!open) return setOpen(true);
      const items = Array.from(root.current!.querySelectorAll<HTMLElement>('[role="menuitem"]'));
      const i = items.indexOf(document.activeElement as HTMLElement);
      items[e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 :
        (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    }
  }}>
    <button ref={trigger} type="button" aria-label={sidebar ? undefined : t("login.account.menu")} aria-haspopup="menu" aria-expanded={open}
      onClick={() => setOpen(!open)} className={sidebar
        ? "flex w-full min-w-0 items-center justify-center gap-3 rounded-control py-2 hover:bg-surface-soft lg:justify-start lg:px-2"
        : "flex rounded-full"}>
      {sidebar && <span className="sr-only">{t("login.account.menu")}</span>}
      {avatar}
      {sidebar && <span className="hidden min-w-0 text-start font-bold wrap-anywhere lg:block">{firstName}</span>}
    </button>
    {open && <div className={`absolute z-30 w-hero-phone max-w-full-menu rounded-card border border-border bg-surface p-3 shadow-notification ${sidebar ? "start-full bottom-0 ms-5" : "end-0 top-full mt-2"}`}>
      <div className="flex items-center gap-3 p-2">{avatar}
        <div className="min-w-0 wrap-anywhere"><strong>{name}</strong><p className="text-text-muted">{"@"}{username}</p></div>
      </div>
      <p className="border-b border-border px-2 pb-3 text-sm text-text-muted">{t("login.account.private")}</p>
      <div role="menu" aria-label={t("login.account.menu")} className="mt-1">
        <Link data-primary-action role="menuitem" tabIndex={-1} href="/streaks" className={item} onClick={close}>{t("login.account.streaks")}</Link>
        <Link role="menuitem" tabIndex={-1} href="/settings" className={item} onClick={close}>{t("tabs.settings")}</Link>
        <form action={async () => { if (await signOut() === "error") setFailed(true); }}>
          <button role="menuitem" tabIndex={-1} className={item + " text-alert-text"}>{t("settings.account.signOut")}</button>
        </form>
      </div>
      {failed && <p role="alert">{t("app.error")}</p>}
    </div>}
  </div>;
}
