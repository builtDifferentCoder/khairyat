"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export function NavigationProgress() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const bar = useRef<HTMLDivElement>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bar.current?.removeAttribute("data-active");
    if (timeout.current) clearTimeout(timeout.current);
  }, [path, search]);

  useEffect(() => {
    function start() {
      if (timeout.current) clearTimeout(timeout.current);
      bar.current?.setAttribute("data-active", "");
      timeout.current = setTimeout(() => bar.current?.removeAttribute("data-active"), 10_000);
    }
    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(target instanceof HTMLAnchorElement) || target.download || target.target && target.target !== "_self") return;
      const next = new URL(target.href);
      const current = new URL(location.href);
      if (next.origin === current.origin && (next.pathname !== current.pathname || next.search !== current.search)) start();
    }
    document.addEventListener("click", click, { capture: true });
    window.addEventListener("popstate", start);
    return () => {
      document.removeEventListener("click", click, { capture: true });
      window.removeEventListener("popstate", start);
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, []);

  return <div ref={bar} className="route-progress" aria-hidden="true" data-navigation-progress />;
}
