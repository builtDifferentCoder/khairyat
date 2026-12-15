import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function PeopleSegments({ watching }: { watching: boolean }) {
  const t = await getTranslations("tabs");
  return <nav aria-label={t("peopleMobile")} className="my-3 grid max-w-app grid-cols-2 rounded-control bg-surface-soft p-1">
    {(["people", "lookingOut"] as const).map((key, index) => {
      const current = watching === Boolean(index);
      return <Link key={key} href={index ? "/looking-out-for" : "/people"} aria-current={current ? "page" : undefined}
        className={`app-button flex min-h-control items-center justify-center rounded-control px-1 text-center text-sm font-bold ${current ? "bg-surface text-text" : "text-text-muted"}`}>{t(key)}</Link>;
    })}
  </nav>;
}
