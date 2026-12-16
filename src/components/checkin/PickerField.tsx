"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { fieldClasses } from "@/components/ui/Input";
import { cn } from "@/lib/cn";

const smallScreen = "(width < 48rem)";
function subscribe(callback: () => void) {
  const media = window.matchMedia(smallScreen);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
type PickerMode = "phone" | "desktop" | "hydrating";
const screen = (): PickerMode => window.matchMedia(smallScreen).matches ? "phone" : "desktop";
const serverScreen = (): PickerMode => "hydrating";

export function usePickerMode() {
  return useSyncExternalStore(subscribe, screen, serverScreen);
}

export function PickerField({ label, display, hint, open, onOpen, onClose, children }: {
  label: string;
  display: ReactNode;
  hint?: string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  children: (close: () => void) => ReactNode;
}) {
  const id = useId();
  const mode = usePickerMode();
  const narrow = mode === "phone";
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("khairyat:dismiss", onClose);
    return () => window.removeEventListener("khairyat:dismiss", onClose);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
    panel.current?.querySelector<HTMLElement>("[data-picker-focus]")?.focus({ preventScroll: Boolean(modal) });
    return () => {
      if (modal?.open) modal.close();
    };
  }, [open, narrow]);

  function close() {
    onClose();
    window.requestAnimationFrame(() => document.getElementById(`${id}-trigger`)?.focus());
  }

  const content = open && (
    <div ref={panel} data-picker-panel className="flex min-w-0 flex-col gap-3" onKeyDown={(event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    }}>
      {children(close)}
    </div>
  );

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span id={`${id}-label`} className="font-medium">{label}</span>
      {hint && <p id={`${id}-hint`} className="text-sm text-text-muted">{hint}</p>}
      <button type="button" id={`${id}-trigger`} aria-labelledby={`${id}-label ${id}-value`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        aria-expanded={open} aria-controls={open ? `${id}-panel` : undefined}
        aria-haspopup={narrow ? "dialog" : undefined} disabled={mode === "hydrating"} onClick={open ? close : onOpen}
        className={cn(fieldClasses, "flex min-w-0 items-center justify-between gap-3 text-start font-bold")}>
        <span id={`${id}-value`} className="min-w-0 wrap-anywhere">{display}</span>
        <ChevronDown aria-hidden="true" className="size-5 shrink-0" />
      </button>
      {open && (narrow ? (
        <dialog ref={dialog} id={`${id}-panel`} aria-labelledby={`${id}-label`}
          className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-3/4 w-full max-w-none overflow-y-auto overscroll-contain rounded-t-card bg-surface p-4 text-text backdrop:bg-plum/60"
          onCancel={(event) => { event.preventDefault(); close(); }}>
          {content}
        </dialog>
      ) : (
        <div id={`${id}-panel`} className="rule-control min-w-0 rounded-card border-border bg-surface p-4">
          {content}
        </div>
      ))}
    </div>
  );
}

export function PickerHeader({ title, done, onClose }: { title: string; done?: boolean; onClose: () => void }) {
  const t = useTranslations("checkin.pickers");
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl">{title}</h2>
      <Button type="button" variant={done ? "brand" : "secondary"} onClick={onClose}
        className="px-3 text-sm active:brightness-90">
        {t(done ? "done" : "close")}
      </Button>
    </div>
  );
}
