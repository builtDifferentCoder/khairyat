import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";
import { BrandIcon } from "@/components/ui/Wordmark";

export async function DonateCard({ sidebar = false }: { sidebar?: boolean } = {}) {
  const url = process.env.NEXT_PUBLIC_DONATE_URL;
  if (!url || !URL.canParse(url) || new URL(url).protocol !== "https:") return null;
  const t = await getTranslations("checkin.settings");
  return (
    <section className={`flex gap-3 rounded-card bg-plum p-4 text-on-plum ${sidebar ? "flex-col" : "flex-wrap items-center"}`}>
      {!sidebar && <BrandIcon />}
      <div className="min-w-0 flex-1">
        <p className="font-bold">{t("keepFree")}</p>
        <p className="text-sm text-on-plum-muted">{t("donation")}</p>
      </div>
      <ButtonLink href={url} variant="brand" className="donate-button">{t("donate")}</ButtonLink>
    </section>
  );
}
