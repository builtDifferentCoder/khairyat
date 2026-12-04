import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

export function TodayTimeline() {
  const t = useTranslations("hero.timeline");
  return (
    <figure className="p-6 lg:px-12 lg:pb-14 lg:pt-10">
      <h2 className="mb-4 text-block">{t("axis")}</h2>
      <ol className="border-y-2 border-current">
        <li className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-current py-4">
          <span className="font-mono font-bold">{"09:00"}</span>
          <span >{t("sent")}</span>
        </li>
        <li className="flex flex-wrap items-baseline justify-between gap-x-4 py-4">
          <span className="font-bold">{"09:12"}</span>
          <span className="inline-flex items-center gap-2">
            {t("replied")}<Check aria-hidden="true" className="size-5" />
          </span>
        </li>
      </ol>
      <figcaption className="mt-5 text-sm">{t("caption")}</figcaption>
    </figure>
  );
}
