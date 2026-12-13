"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useRouter } from "@/i18n/navigation";

export function AdminUserDialog({ userId, title, closeTo, children }: {
  userId: string; title: string; closeTo: string; children: ReactNode;
}) {
  const t = useTranslations("admin.user");
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    const panel = dialog.current;
    if (panel && !panel.open) panel.showModal();
    return () => {
      if (panel?.open) panel.close();
      requestAnimationFrame(() => {
        if (document.querySelector("dialog:modal")) return;
        (document.getElementById(`admin-user-${userId}`) ?? document.getElementById("admin-search"))?.focus({ preventScroll: true });
      });
    };
  }, [userId]);

  function close() {
    router.replace(closeTo, { scroll: false });
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      className="fixed inset-0 m-auto max-h-11/12 w-11/12 max-w-content flex-col overflow-hidden rounded-card border border-border bg-surface text-text open:flex backdrop:bg-plum/60"
      onCancel={(event) => { event.preventDefault(); close(); }}>
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3 md:px-6 md:py-4">
        <h2 id={titleId} className="min-w-0 self-center text-2xl wrap-anywhere md:text-app-heading">{title}</h2>
        <button type="button" aria-label={t("close")} data-primary-action
          className="app-button grid size-control shrink-0 place-items-center rounded-control bg-surface-soft text-text" onClick={close}>
          <X aria-hidden="true" className="size-5" />
        </button>
      </header>
      <div data-dialog-scroll className="flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto overscroll-contain p-4 md:px-6">
        {children}
      </div>
    </dialog>
  );
}
