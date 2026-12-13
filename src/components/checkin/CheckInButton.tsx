"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { checkIn, type Result } from "@/app/actions/checkin";
import { Button } from "@/components/ui/Button";
import { SunIllustration } from "@/components/ui/SunIllustration";
import { ActionNotice } from "./ActionNotice";

export function CheckInButton({ id }: { id: string }) {
  const t = useTranslations("checkin");
  const [state, action, pending] = useActionState<Result, FormData>(checkIn, { status: "idle" });
  return (
    <form action={action} className="flex min-w-0 flex-col items-center gap-3 pb-2 xl:w-dashboard-sun xl:shrink-0">
      <input type="hidden" name="id" value={id} />
      <div className="relative grid size-app-sun max-w-full place-items-center md:size-dashboard-sun">
        <SunIllustration className="absolute inset-0" />
        <Button type="submit" disabled={pending} className="yep-button relative size-yep max-w-full flex-col rounded-full md:size-dashboard-yep">
          <span className="font-display text-3xl font-heavy">{t("today.yes")}</span>
          <span>{pending ? t("forms.working") : t("today.stillHere")}</span>
        </Button>
      </div>
      <ActionNotice action="checkIn" status={state.status} />
    </form>
  );
}
