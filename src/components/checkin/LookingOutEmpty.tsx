import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";

export async function LookingOutEmpty() {
  const t = await getTranslations("checkin.lookingOut");
  return <Card data-clear-state className="text-text-muted">{t("empty")}</Card>;
}
