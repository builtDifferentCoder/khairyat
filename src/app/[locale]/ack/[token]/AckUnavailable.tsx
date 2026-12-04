import { useTranslations } from "next-intl";
import { AjrakBand } from "@/components/ui/AjrakBand";
import { Container } from "@/components/ui/Container";
import { AckHeader } from "./AckHeader";

export function AckUnavailable() {
  const t = useTranslations("ack");
  return (
    <div className="flex min-h-dvh flex-col">
      <AckHeader />
      <main className="flex-1">
        <Container className="max-w-text space-y-4 py-12">
          <h1 className="text-page-mobile">{t("unavailableTitle")}</h1>
          <p>{t("unavailableBody")}</p>
        </Container>
      </main>
      <AjrakBand height="small" />
    </div>
  );
}
