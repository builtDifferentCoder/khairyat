"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export function NavigationProgress() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bar.current?.removeAttribute("data-active");
  }, [path, search]);

  return <div ref={bar} className="route-progress" aria-hidden="true" data-navigation-progress={`${path}?${search}`} />;
}
