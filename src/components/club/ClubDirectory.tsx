"use client";

import { useActionState, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Ban, Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import { respondToClub } from "@/app/actions/club";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { countryName, type ClubResult, type ClubView, type DirectoryMember } from "@/lib/club/model";
import { GhostAvatar, GhostPattern } from "./GhostAvatar";
import { ClubNotice } from "./ClubForms";

type FormAction = (form: FormData) => void;

function TargetForm({ member, action, children, className }: {
  member: string; action: FormAction; children: ReactNode; className?: string;
}) {
  return (
    <form action={action} className={className}>
      <input name="member" type="hidden" value={member} />
      {children}
    </form>
  );
}

function SafetyControls({ member, action, pending, onReport, compact = false }: {
  member: DirectoryMember; action: FormAction; pending: boolean; onReport: (member: DirectoryMember) => void; compact?: boolean;
}) {
  const t = useTranslations("club");
  return (
    <div className={compact ? "relative flex w-full min-w-0 items-start justify-center gap-1" : "flex w-full min-w-0 flex-col gap-1 xl:flex-row"}>
      <TargetForm member={member.public_id} action={action} className={compact ? undefined : "w-full"}>
        <button type="submit" name="operation" value="block" disabled={pending}
          className={`app-button inline-flex items-center justify-center rounded-button text-sm font-bold disabled:opacity-60 ${compact ? "size-touch bg-bg" : "min-h-control w-full bg-ghost-surface px-2 text-ghost-ink"}`}
          aria-label={t("blockMember", { letter: member.letter })}>{compact ? <Ban aria-hidden="true" className="size-4 shrink-0" /> : t("block")}</button>
      </TargetForm>
      <div className={compact ? undefined : "w-full"}>
        <button type="button" aria-label={t("reportMember", { letter: member.letter })} aria-haspopup="dialog"
          onClick={() => onReport(member)}
          className={`app-button flex items-center justify-center rounded-button font-bold ${compact ? "size-touch bg-surface-soft" : "min-h-control w-full bg-ghost-surface px-2 text-sm text-ghost-ink"}`}>
          {compact ? <Flag aria-hidden="true" className="size-4" /> : t("report")}
        </button>
      </div>
    </div>
  );
}

function ReportDialog({ member, close }: { member: DirectoryMember; close: (reported: boolean) => void }) {
  const t = useTranslations("club");
  const heading = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [report, action, pending] = useActionState<ClubResult, FormData>(respondToClub, { status: "idle" });
  useEffect(() => {
    const panel = dialog.current;
    if (panel && !panel.open) panel.showModal();
  }, []);
  useEffect(() => {
    if (report.status === "reported") dialog.current?.close();
  }, [report]);
  return (
    <dialog ref={dialog} aria-labelledby={heading} onClose={() => close(report.status === "reported")}
      className="fixed inset-0 m-auto max-h-11/12 w-11/12 max-w-app rounded-card border border-border bg-surface p-5 text-text backdrop:bg-plum/60">
      <h2 id={heading} className="text-xl">{t("reportMember", { letter: member.letter })}</h2>
      <TargetForm member={member.public_id} action={action} className="mt-3 flex min-w-0 flex-col gap-3">
        <label className="flex min-w-0 flex-col gap-1 text-sm font-bold">
          <span>{t("reason")}</span>
          <select name="reason" className="min-h-control w-full min-w-0 rounded-input border border-border bg-bg px-2">
            {(["harassment", "contact", "money", "other"] as const).map((reason) => <option value={reason} key={reason}>{t(`reasons.${reason}`)}</option>)}
          </select>
        </label>
        {report.status !== "reported" && <ClubNotice status={report.status} />}
        <Button type="submit" name="operation" value="report" disabled={pending}>{t("report")}</Button>
        <Button variant="secondary" onClick={() => dialog.current?.close()}>{t("decline")}</Button>
      </TargetForm>
    </dialog>
  );
}

type MemberControls = { member: DirectoryMember; action: FormAction; pending: boolean; onReport: (member: DirectoryMember) => void };

function Tile({ member, action, pending, onReport }: MemberControls) {
  const t = useTranslations("club");
  const variant = member.pair_state === "ghosted" ? "ghosted" : member.glowing ? "glowing" : member.pair_state === "kept" ? "buddy" : "default";
  const destination = member.pair_state === "kept" ? `/club/buddy?peer=${member.public_id}` :
    member.pair_state === "ready" || member.pair_state === "in_room" ? `/club/ghost/${member.public_id}` : null;
  const stateStyle = "flex min-h-control w-full items-center justify-center text-sm text-text-muted";
  return (
    <li className="relative flex min-w-0 flex-col items-center gap-2 rounded-card border border-border bg-surface p-2 text-center">
      <GhostAvatar letter={member.letter} variant={variant} />
      <span className="sr-only">{member.letter}</span>
      <p className="text-sm font-bold">{countryName(member.country_code) ?? t("somewhere")}</p>
      {member.can_request ? (
        <TargetForm member={member.public_id} action={action} className="w-full">
          <button type="submit" name="operation" value="request" disabled={pending} data-primary-action
            className="app-button inline-flex min-h-control w-full items-center justify-center rounded-control bg-surface-soft px-1 text-sm font-bold disabled:opacity-60">
            {t("request")}
          </button>
        </TargetForm>
      ) : member.pair_state && destination ? (
        <Link href={destination} prefetch={null} className={`app-button rounded-control ${stateStyle}`}>
          {t(`state.${member.pair_state}`)}
        </Link>
      ) : member.pair_state && (
        <p className={stateStyle}>
          {member.incoming ? t("requestHeading") : t(`state.${member.pair_state}`)}
        </p>
      )}
      <div className="mt-auto w-full"><SafetyControls member={member} action={action} pending={pending} onReport={onReport} compact /></div>
    </li>
  );
}

function AcceptRequest({ disabled }: { disabled: boolean }) {
  const t = useTranslations("club");
  const form = useFormStatus();
  const pending = form.pending && form.data.get("operation") === "accept";
  return <button type="submit" name="operation" value="accept" disabled={disabled || pending} aria-busy={pending || undefined}
    className="app-button min-h-control w-full rounded-button bg-ghost-mint px-2 font-bold text-ghost-bg disabled:opacity-60 xl:col-span-full">
    {pending && <span aria-hidden="true" data-button-spinner className="button-spinner me-2 inline-block size-4 rounded-full align-middle" />}
    {t("accept")}
  </button>;
}

function RequestCard({ member, action, pending, onReport, canRespond }: MemberControls & { canRespond: boolean }) {
  const t = useTranslations("club");
  return (
    <article className="relative isolate grid min-w-0 justify-items-center gap-3 overflow-hidden rounded-block bg-ghost-bg p-5 text-center text-ghost-ink xl:grid-cols-3 xl:gap-2 xl:p-4">
      <GhostPattern />
      <h2 className="club-display text-sm font-bold uppercase text-ghost-mint xl:col-span-full xl:justify-self-start">{t("requestHeading")}</h2>
      <GhostAvatar letter={member.letter} className="size-24 text-4xl xl:size-16 xl:text-2xl" />
      <div className="grid min-w-0 content-center gap-2 xl:col-span-2 xl:text-start">
        <h3 className="club-display text-xl">{t("requestTitle", { letter: member.letter })}</h3>
        <p className="text-ghost-muted">{countryName(member.country_code) ?? t("somewhere")}</p>
      </div>
      {canRespond && <TargetForm member={member.public_id} action={action} className="grid w-full gap-2 xl:contents">
        <AcceptRequest disabled={pending} />
        <button type="submit" name="operation" value="decline" disabled={pending}
          className="app-button min-h-control rounded-button bg-ghost-surface px-2 font-bold text-ghost-ink disabled:opacity-60 xl:w-full">{t("decline")}</button>
      </TargetForm>}
      <div className={`w-full ${canRespond ? "xl:col-span-2" : "xl:col-span-full"}`}>
        <SafetyControls member={member} action={action} pending={pending} onReport={onReport} />
      </div>
      <p className="text-sm text-ghost-muted xl:col-span-full">{t("requestSafety")}</p>
    </article>
  );
}

export function ClubDirectory({ members, canRespond, view, board, heading }: {
  members: DirectoryMember[]; canRespond: boolean; view: ClubView; board?: ReactNode; heading: ReactNode;
}) {
  const t = useTranslations("club");
  const [result, action, pending] = useActionState<ClubResult, FormData>(respondToClub, { status: "idle" });
  const [reportTarget, setReportTarget] = useState<DirectoryMember | null>(null);
  const [reportSent, setReportSent] = useState(false);
  function openReport(member: DirectoryMember) {
    setReportSent(false);
    setReportTarget(member);
  }
  const requests = members.filter(({ incoming }) => incoming);
  const hasAside = requests.length > 0 || Boolean(board);
  const showRequest = view === "requests" && requests.length > 0;
  return (
    <div className="grid gap-4">
      <ClubNotice status={result.status} />
      {reportSent && <ClubNotice status="reported" />}
      {reportTarget && <ReportDialog member={reportTarget} close={(sent) => {
        setReportTarget(null);
        setReportSent(sent);
      }} />}
      <div data-clear-state={members.length === 0 || undefined} className="club-directory-layout grid min-w-0 gap-5">
        <div className="club-directory-heading grid min-w-0 content-start gap-4">{heading}</div>
        {hasAside && (
          <aside data-club-request-visible={showRequest || undefined} className={`club-directory-aside min-w-0 content-start gap-3 ${showRequest ? "grid" : "hidden xl:grid"}`}>
            {requests.map((member) => <RequestCard key={member.public_id} member={member} action={action} canRespond={canRespond} pending={pending} onReport={openReport} />)}
            {board && <div className="hidden xl:block">{board}</div>}
          </aside>
        )}
        {members.length ? (
          <ul aria-label={t(view)} className="club-directory-members grid min-w-0 auto-rows-min grid-cols-2 gap-2 club-grid:grid-cols-3 lg:grid-cols-4">
            {members.map((member) => <Tile key={member.public_id} member={member} action={action} pending={pending} onReport={openReport} />)}
          </ul>
        ) : <p className="club-directory-members w-full max-w-app self-start rounded-card bg-surface-soft p-4 text-text-muted">{t("empty")}</p>}
      </div>
    </div>
  );
}
