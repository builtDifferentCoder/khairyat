"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function DashboardProfileMenu({ label, avatar, children }: { label: string; avatar: ReactNode; children: ReactNode }) {
  const [mode, setMode] = useState<"preview" | "pinned" | null>(null);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mode) return;

    function dismissOutside(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setMode(null);
    }

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (rootRef.current?.contains(document.activeElement)) buttonRef.current?.focus();
      setMode(null);
    }

    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [mode]);

  return (
    <div ref={rootRef} className="shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={mode !== null}
        aria-controls={panelId}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setMode((current) => current ?? "preview");
        }}
        onPointerLeave={() => setMode((current) => current === "preview" ? null : current)}
        onClick={() => setMode((current) => current === "pinned" ? null : "pinned")}
        className="grid size-control cursor-pointer place-items-center rounded-full hover:bg-bg-subtle"
      >
        {avatar}
      </button>
      <div
        id={panelId}
        hidden={mode === null}
        className="dashboard-profile-panel absolute inset-x-0 top-full z-20 mt-2 rounded-md border border-border bg-surface-raised p-2 shadow-popover md:bottom-full md:top-auto md:mt-0 md:mb-2"
      >
        {children}
      </div>
    </div>
  );
}
