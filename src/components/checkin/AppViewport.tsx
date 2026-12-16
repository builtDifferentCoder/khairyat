"use client";

import { usePathname } from "@/i18n/navigation";
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { RouteSkeleton } from "./RouteSkeleton";

const screens = {
  "/invites": "invites", "/today": "today", "/people": "people", "/looking-out-for": "watching", "/club": "club", "/settings": "settings",
} as const;
type TabPath = keyof typeof screens;

let destination: TabPath | null = null;
let timeout: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function update(next: TabPath | null) {
  clearTimeout(timeout);
  destination = next;
  listeners.forEach((listener) => listener());
  if (next) timeout = setTimeout(() => update(null), 10_000);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function clearPendingTab() { update(null); }

export function navigateAppTab(href: string) {
  if (Object.hasOwn(screens, href)) update(href as TabPath);
}

export function AppViewport({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const pending = useSyncExternalStore(subscribe, () => destination, () => null);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (pending === pathname) update(null);
  }, [pathname, pending]);
  const awaitingTab = pending && pending !== pathname;
  useLayoutEffect(() => {
    if (main.current) main.current.scrollTop = 0;
  }, [pathname, awaitingTab]);
  return (
    <main ref={main} id="main" data-app-content data-app-scroll aria-busy={awaitingTab || undefined}
      className="mx-auto flex min-h-0 w-full min-w-0 max-w-app flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6 pt-3 md:max-w-dashboard md:gap-6 md:overflow-visible md:px-6 md:py-8 lg:px-8">
      {awaitingTab ? <RouteSkeleton screen={screens[pending]} /> : children}
    </main>
  );
}
