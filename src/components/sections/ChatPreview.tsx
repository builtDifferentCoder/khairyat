import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

function Bubble({ parent, time, children }: { parent?: boolean; time: string; children: ReactNode }) {
  return (
    <div className={cn("w-fit px-4 py-3", parent ? "self-end bg-indigo text-text-on-color" : "me-8 bg-bg-subtle")}>
      <p>{children} <span className="font-mono text-xs">{time}</span></p>
    </div>
  );
}

export function ChatPreview() {
  const t = useTranslations("how.chat");
  return (
    <figure className="self-start rule-block border-border-strong bg-surface">
      <p className="bg-ink px-5 py-3 font-bold text-text-on-color">{t("header")}</p>
      <div className="flex flex-col gap-3 p-4">
        <Bubble time="09:00">{t("incoming")}</Bubble>
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-2 bg-ok px-3 py-2 text-sm font-bold text-text-on-ok">
            <Check aria-hidden="true" className="size-4" />{t("ok")}
          </span>
          <span className="inline-flex items-center gap-2 bg-alert px-3 py-2 text-sm font-bold text-text-on-color">
            <X aria-hidden="true" className="size-4" />{t("help")}
          </span>
        </div>
        <Bubble parent time="09:12">{t("outgoing")}</Bubble>
        <Bubble time="09:12">{t("thanks")}</Bubble>
      </div>
    </figure>
  );
}
