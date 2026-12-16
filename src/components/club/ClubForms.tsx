"use client";

import { useActionState, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { joinClub, saveClubSettings } from "@/app/actions/club";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import type { ClubResult, ClubSettings } from "@/lib/club/model";

const inputStyle = "min-h-control w-full rounded-input border border-border bg-bg px-3 text-text";

export function ClubNotice({ status }: ClubResult) {
  const t = useTranslations("club.status");
  if (status === "idle") return null;
  return <Notice tone={["saved", "requested", "declined", "ready", "blocked", "reported"].includes(status) ? "success" : "error"}>{t(status)}</Notice>;
}

function LabelledField({ title, children }: { title: string; children: ReactNode }) {
  return <label className="flex min-w-0 flex-col items-start gap-2 font-bold"><span>{title}</span>{children}</label>;
}

export function ClubJoinForm({ country }: { country: string }) {
  const t = useTranslations("club");
  const [state, action, pending] = useActionState<ClubResult, FormData>(joinClub, { status: "idle" });
  return (
    <form action={action} className="flex w-full max-w-app flex-col gap-5 rounded-block border border-border bg-surface p-5">
      <h2 className="text-2xl">{t("join")}</h2>
      <p className="text-text-muted">{t("country", { country })}</p>
      <LabelledField title={t("birth")}>
        <input name="birth" type="date" data-primary-action required aria-describedby="birth-help" className={inputStyle} />
      </LabelledField>
      <p id="birth-help" className="text-sm text-text-muted">{t("birthHelp")}</p>
      <section className="flex flex-col gap-2 rounded-card bg-surface-soft p-4">
        <h3 className="text-lg">{t("rulesHeading")}</h3>
        <ul className="list-disc ps-5">
          {(["kind", "address", "money", "harassment", "reports"] as const).map((rule) => <li key={rule}>{t(`rules.${rule}`)}</li>)}
        </ul>
      </section>
      <label htmlFor="club-rules" className="flex min-h-control items-center gap-3 font-bold">
        <input id="club-rules" name="rules" type="checkbox" required className="size-control shrink-0 accent-coral" />
        <span>{t("agree")}</span>
      </label>
      <ClubNotice status={state.status} />
      <Button type="submit" data-primary-action pending={pending}>{t("join")}</Button>
    </form>
  );
}

export function ClubSettingsForm({ settings }: { settings: ClubSettings }) {
  const t = useTranslations("club.admin");
  const [state, action, pending] = useActionState<ClubResult, FormData>(saveClubSettings, { status: "idle" });
  const confirmation = useRef<HTMLInputElement>(null);
  const toggles = [
    ["club", settings.club_enabled], ["rooms", settings.ghost_room_enabled],
  ] as const;
  const fields = [
    ["requests", settings.requests_per_day, 1, 100], ["dailyRooms", settings.rooms_per_day, 1, 50],
    ["days", settings.rerequest_after_days, 1, 365], ["badges", settings.leaderboard_top_n_badge, 0, 20],
  ] as const;
  return (
    <form
      action={action}
      onReset={(event) => {
        // React resets the form even when the action returns a save error.
        event.preventDefault();
        if (confirmation.current) confirmation.current.checked = false;
      }}
      className="flex w-full max-w-text flex-col gap-5 rounded-block border border-border bg-surface p-5"
    >
      <div className="grid gap-3 md:grid-cols-2">
        {toggles.map(([key, checked]) => (
          <label key={key} htmlFor={`club-setting-${key}`} className="flex min-h-control items-center gap-3 rounded-card bg-surface-soft p-3 font-bold">
            <input id={`club-setting-${key}`} name={key} type="checkbox" role="switch" defaultChecked={checked} className="size-control shrink-0 accent-coral" />
            <span>{t(key)}</span>
          </label>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {fields.map(([key, value, min, max]) => (
          <LabelledField key={key} title={t(key)}>
            <input name={key} type="number" min={min} max={max} defaultValue={value} required className={inputStyle} />
          </LabelledField>
        ))}
      </div>
      <LabelledField title={t("terms")}>
        <textarea name="terms" rows={6} maxLength={16000} defaultValue={settings.blocked_terms.join("\n")} className={`${inputStyle} py-2`} />
      </LabelledField>
      <label htmlFor="club-settings-confirm" className="flex min-h-control items-center gap-3 font-bold">
        <input ref={confirmation} id="club-settings-confirm" name="confirm" type="checkbox" required className="size-control shrink-0 accent-coral" />
        <span>{t("confirm")}</span>
      </label>
      {state.status === "unavailable"
        ? <Notice tone="error">{t("saveFailed")}</Notice>
        : <ClubNotice status={state.status} />}
      <Button type="submit" pending={pending}>{t("save")}</Button>
    </form>
  );
}
