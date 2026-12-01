import { CheckCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

function Bubble({ from, time, children }: { from: "them" | "parent"; time: string; children: ReactNode }) {
  return (
    <div className={cn("flex", from === "parent" ? "justify-end ps-10" : "justify-start pe-10")}>
      <div className={cn("rounded-chat px-3 py-2 text-text", from === "parent" ? "bg-chat-out" : "bg-chat-in")}>
        <p className="text-md">{children}</p>
        <p className="mt-1 flex items-center justify-end gap-1 font-mono text-xs text-text-muted tabular">
          {time}
          {from === "parent" && <CheckCheck aria-hidden="true" strokeWidth={1.5} className="size-4 text-primary" />}
        </p>
      </div>
    </div>
  );
}

/**
 * A plain chat panel (not a phone frame) showing the check-in in the site's language.
 * Emoji appear only inside the bubbles, as WhatsApp users actually see them.
 */
export function ChatPreview() {
  const t = useTranslations("how.chat");
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-md border border-border bg-surface">
        <p className="border-b border-border px-4 py-3 text-md font-semibold text-text">{t("header")}</p>
        <div className="flex flex-col gap-3 p-4">
          <Bubble from="them" time="09:00">
            {t("incoming")}
          </Bubble>
          <div className="grid grid-cols-2 gap-2 pe-10">
            {[t("ok"), t("help")].map((label) => (
              <span
                key={label}
                className="rounded-sm border border-border px-2 py-2 text-center text-sm font-medium text-primary"
              >
                {label}
              </span>
            ))}
          </div>
          <Bubble from="parent" time="09:12">
            {t("outgoing")}
          </Bubble>
          <Bubble from="them" time="09:12">
            {t("thanks")}
          </Bubble>
        </div>
      </div>
      <figcaption className="text-sm text-text-muted">{t("caption")}</figcaption>
    </figure>
  );
}
