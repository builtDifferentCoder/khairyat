"use client";

import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";

export function StreakCelebration({ event, message }: { event: string; message: string }) {
  const banner = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = banner.current;
    if (!node) return;
    try {
      if (node.hidden && localStorage.getItem("khairyat-tier") === event) return;
      localStorage.setItem("khairyat-tier", event);
    } catch { /* The message still works when local storage is unavailable. */ }
    node.hidden = false;
    const timer = setTimeout(() => { node.hidden = true; }, 5000);
    return () => clearTimeout(timer);
  }, [event]);
  return <span hidden role="status" ref={banner} className="streak-celebration rounded-card bg-sun px-3 py-2 font-bold text-on-bright">
    <Sparkles aria-hidden className="me-2 inline size-5" />{message}
  </span>;
}
