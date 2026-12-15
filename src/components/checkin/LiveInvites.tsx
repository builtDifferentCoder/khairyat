"use client";

import { useEffect, useId } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { TabAttention } from "@/components/ui/AppTabs";
import { supabasePublicEnv } from "@/lib/supabase/config";
import { usePathname } from "@/i18n/navigation";

export function LiveInvites({ count, topic, live }: { live: boolean; count: number; topic: string | null }) {
  const id = useId();
  const t = useTranslations("invites");
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (!live) return;
    const previous = document.title;
    const title = count ? `(${count}) Khairyat` : "Khairyat";
    document.title = title;
    const setBadge = (n: number) => (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {});
    setBadge(count);
    let disposed = false;
    let disconnect: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 250);
    };
    window.addEventListener("focus", update);
    const config = supabasePublicEnv();
    if (config && topic) void import("@supabase/supabase-js").then(({ createClient }) => {
      if (disposed) return;
      const client = createClient(config.url, config.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const channel = client.channel("inbox:" + topic).on("broadcast", { event: "changed" }, update).subscribe();
      disconnect = () => { void client.removeChannel(channel); };
    }).catch(() => {});
    return () => {
      disposed = true;
      clearTimeout(timer);
      disconnect?.();
      window.removeEventListener("focus", update);
      if (document.title === title) document.title = previous;
      setBadge(0);
    };
  }, [count, topic, router, path, live]);
  return count > 0 ? <TabAttention invite id={id + "-count"} count={count} description={t("count", { count })} /> : null;
}
