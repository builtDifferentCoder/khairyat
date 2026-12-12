import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/cn";

export async function SetupProgress({ step }: { step: 1 | 2 | 3 }) {
  const t = await getTranslations("checkin.setup");
  return (
    <div className="flex gap-2" role="img" aria-label={t("step", { step })}>
      {[1, 2, 3].map((part) => <span key={part} className={cn("h-1 flex-1 rounded-full", part <= step ? "bg-coral" : "bg-border")} />)}
    </div>
  );
}
