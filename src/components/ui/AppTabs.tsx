import { Settings, Sun, UsersRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

const tabs = [
  { id: "today", icon: Sun },
  { id: "people", icon: UsersRound },
  { id: "settings", icon: Settings },
] as const;
type Tab = (typeof tabs)[number]["id"];

export async function AppTabs({ active, links }: { active: Tab; links: Record<Tab, string> }) {
  const t = await getTranslations("tabs");
  return (
    <nav aria-label={t("label")} className="grid grid-cols-3 border-t border-border bg-bg px-2 py-2 md:flex md:justify-center">
      {tabs.map(({ id, icon: Icon }) => (
        <Link key={id} href={links[id]} aria-current={id === active ? "page" : undefined}
          className={`app-button flex min-h-control min-w-control flex-col items-center justify-center gap-1 rounded-tile px-1 py-2 text-center text-xs font-bold hover:bg-surface-soft md:flex-row md:px-4 ${id === active ? "text-active-tab" : "text-text-subtle"}`}>
          <Icon aria-hidden="true" className="size-6 shrink-0" />
          {t(id)}
        </Link>
      ))}
    </nav>
  );
}
