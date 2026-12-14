import { Eye, Ghost, Settings, Sun, UsersRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

const tabs = [
  { id: "today", icon: Sun },
  { id: "people", icon: UsersRound },
  { id: "lookingOut", icon: Eye },
  { id: "club", icon: Ghost },
  { id: "settings", icon: Settings },
] as const;

export type AppTab = (typeof tabs)[number]["id"];

type TabLinks = Record<Exclude<AppTab, "club">, string> & Partial<Record<"club", string>>;

export async function AppTabs({ active, links, sidebar = false, attention = 0 }: {
  active: AppTab; links: TabLinks; sidebar?: boolean; attention?: number;
}) {
  const t = await getTranslations("tabs");
  const attentionId = sidebar ? "sidebar-watch-attention" : "mobile-watch-attention";
  return (
    <nav aria-label={t("label")} className={sidebar ? "flex flex-col gap-1" :
      `grid ${links.club ? "grid-cols-5" : "grid-cols-4"} border-t border-border bg-bg px-2 py-2`}>
      {tabs.flatMap(({ id, icon: Icon }) => {
        const href = links[id];
        if (!href) return [];
        const count = id === "lookingOut" ? attention : 0;
        const current = id === active;
        const label = !sidebar && links.club && (id === "people" || id === "lookingOut" || id === "club") ? `${id}Mobile` : id;
        return (
          <Link key={id} href={href} aria-current={current ? "page" : undefined}
            aria-describedby={count > 0 ? attentionId : undefined}
            className={`app-button relative flex min-h-control min-w-0 items-center justify-center gap-1 rounded-control font-bold hover:bg-surface-soft ${sidebar
              ? "px-2 py-3 text-sm lg:justify-start lg:gap-3 lg:px-4"
              : "flex-col px-1 py-2 text-center text-xs leading-tight"} ${current ? "bg-bg-warm text-active-tab" : "text-text-muted"}`}>
            <Icon aria-hidden="true" className="size-6 shrink-0" />
            <span className={sidebar ? "sr-only lg:not-sr-only" : "text-balance"}>{t(label)}</span>
            {count > 0 && <>
              <span aria-hidden="true" className="absolute end-1 top-0 rounded-full bg-alert-soft px-2 text-xs text-alert-text lg:static lg:ms-auto">
                {count}
              </span>
              <span id={attentionId} hidden>{t("lookingOutAttention", { count })}</span>
            </>}
          </Link>
        );
      })}
    </nav>
  );
}
