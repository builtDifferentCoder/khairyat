import { CheckCheck } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

function Bubble({ from, time, children }: { from: "them" | "me"; time: string; children: ReactNode }) {
  return (
    <div className={cn("flex", from === "me" ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-full rounded-md px-3 py-2 text-ink-900",
          from === "me" ? "bg-green-50" : "border-thin border-line-200 bg-paper-0",
        )}
      >
        <p lang="ur" dir="rtl" className="text-md">
          {children}
        </p>
        <p className="mt-1 flex items-center justify-end gap-1 text-xs text-ink-700">
          {time}
          {from === "me" && <CheckCheck aria-hidden="true" strokeWidth={1.5} className="size-4 text-green-700" />}
        </p>
      </div>
    </div>
  );
}

/** HTML/CSS WhatsApp check-in, copy from docs/content.md (Phone mockup). */
export function PhoneMockup() {
  return (
    <figure className="mx-auto w-full max-w-phone">
      <div className="overflow-hidden rounded-lg border-thin border-line-200 bg-paper-0 shadow-card">
        <div className="flex items-center gap-3 bg-green-700 px-4 py-3 text-paper-0">
          <span
            aria-hidden="true"
            className="flex size-8 items-center justify-center rounded-pill bg-paper-0 font-display text-md font-semibold text-green-700"
          >
            K
          </span>
          <span className="text-md font-semibold">Khairiyat ✓</span>
        </div>
        <div className="flex flex-col gap-3 bg-paper-100 p-4">
          <Bubble from="them" time="9:00 am">
            السلام علیکم امی! آج آپ کیسی ہیں؟ نیچے بٹن دبا کر بتا دیں۔
          </Bubble>
          <div className="grid grid-cols-2 gap-2">
            {["میں ٹھیک ہوں 👍", "مدد چاہیے"].map((label) => (
              <span
                key={label}
                lang="ur"
                dir="rtl"
                className="rounded-md border-thin border-line-200 bg-paper-0 px-2 py-1 text-center text-sm font-medium text-green-700"
              >
                {label}
              </span>
            ))}
          </div>
          <Bubble from="me" time="9:12 am">
            میں ٹھیک ہوں 👍
          </Bubble>
          <Bubble from="them" time="9:12 am">
            شکریہ امی! آپ کے بچوں کو بتا دیا ہے ❤️
          </Bubble>
        </div>
      </div>
      <figcaption className="sr-only">An example morning check-in on WhatsApp, in Urdu.</figcaption>
    </figure>
  );
}
