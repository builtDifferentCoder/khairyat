import "server-only";

import { z } from "zod";
import type { AdminContext } from "@/lib/auth/admin";
import { buddyTranscript, clubReportReason } from "@/lib/club/ghost-model";

export const clubModeration = z.enum(["dismiss", "warn", "suspend", "ban", "ban-account", "remove-entry", "grant-badge", "remove-badge"]);
export type ClubModeration = z.infer<typeof clubModeration>;

const date = z.string();
const country = z.string().nullable();
const count = z.number().int().nonnegative();
const source = z.enum(["ghost_room", "buddy_chat", "profile"]);
const status = z.enum(["open", "actioned", "dismissed"]);
const outcome = z.enum(["kept", "ghosted", "no_show"]);
const sanction = z.enum(["warning", "suspension", "ban", "leaderboard_removal"]);

const member = z.object({
  id: z.uuid(), letter: z.string(), country, adult: z.boolean(), status: z.enum(["active", "suspended", "banned"]),
  buddies: count, made: count, received: count,
  countries: z.array(z.object({ country_code: country, checked_at: date, timezone_mismatch: z.boolean(), changed: z.boolean() })),
  rooms: z.array(z.object({ ended_at: date, outcome })),
  reports: z.array(z.object({ id: z.uuid(), reason: clubReportReason, status, created_at: date, made: z.boolean() })),
  sanctions: z.array(z.object({ type: sanction, reason: z.string(), starts_at: date, ends_at: date.nullable() })),
});
export type ClubAdminMember = z.infer<typeof member>;

const overview = z.object({
  members: count, eligible: count, requests: count, accepted: count, declined: count, ignored: count, opened: count,
  finished: count, noShows: count, kept: count, ghosted: count, reports: count, sanctions: count,
  hours: z.array(z.object({ hour: count, total: count })), countries: z.array(z.object({ country_code: z.string(), total: count })),
});
const reportFields = { id: z.uuid(), reason: clubReportReason, source, status, created_at: date };
const reports = z.object({
  queue: z.array(z.object({ ...reportFields, letter: z.string().nullable(), country_code: country, total: count.nullable() })),
  detail: z.object({
    ...reportFields, details: z.string().nullable(), note: z.string().nullable(),
    transcript: z.array(buddyTranscript.element).max(200).nullable(),
    reporter: member.nullable(), reported: member.nullable(),
  }).nullable(),
});
const flags = z.array(z.object({
  user_id: z.uuid(), letter: z.string(), country_code: country,
  reasons: z.array(z.object({ kind: z.enum(["timezone", "country", "requests", "ghosted", "reports", "filters", "blocks"]), count })),
}));
const board = z.object({
  week: z.iso.date(), live: z.boolean(), weeks: z.array(z.iso.date()),
  entries: z.array(z.object({ user_id: z.uuid(), letter: z.string(), country_code: country, rank: count, kept_count: count, badge: z.boolean() })),
});

const sampleId = "6c4617b9-4906-4cbb-b301-000000000001";
const reporterId = "6c4617b9-4906-4cbb-b301-000000000002";
const sampleReport = "5c4617b9-4906-4cbb-b301-000000000001";
const sampleAt = "2026-12-12T08:15:00Z";
const liveWeek = "2026-12-14";
const archivedWeek = "2026-12-07";
const testState = globalThis as typeof globalThis & {
  clubReviewActions?: Map<string, { operation: ClubModeration; note: string; days: number | null; report: string | null }>;
};

function fixtureMember(context: Extract<AdminContext, { test: true }>, id: string) {
  if (!context.testKey.startsWith("club-admin") || (id !== sampleId && id !== reporterId)) return null;
  const action = id === sampleId ? testState.clubReviewActions?.get(context.testKey) : undefined;
  const changed = action?.operation === "suspend" ? "suspended" : action?.operation === "ban" || action?.operation === "ban-account" ? "banned" : "active";
  return member.parse({
    id, letter: id === sampleId ? "A" : "B", country: id === sampleId ? "GB" : "CA", adult: true, status: changed,
    buddies: 5, made: id === reporterId ? 1 : 0, received: id === sampleId ? 2 : 0,
    countries: [{ country_code: id === sampleId ? "GB" : "CA", checked_at: sampleAt, timezone_mismatch: id === sampleId, changed: false }],
    rooms: [{ ended_at: sampleAt, outcome: "kept" }, { ended_at: "2026-12-11T08:15:00Z", outcome: "ghosted" }],
    reports: [{ id: sampleReport, reason: "harassment", status: action?.report ? action.operation === "dismiss" ? "dismissed" : "actioned" : "open",
      created_at: sampleAt, made: id === reporterId }],
    sanctions: action && changed !== "active" ? [{ type: changed === "banned" ? "ban" : "suspension", reason: action.note,
      starts_at: sampleAt, ends_at: changed === "banned" ? null : new Date(+context.now + (action.days ?? 7) * 86_400_000).toISOString() }] : [],
  });
}

async function fetchClub<T>(context: Extract<AdminContext, { test: false }>, schema: z.ZodType<T>, name: string, args: Record<string, unknown>) {
  const { data, error } = await context.db.rpc(name, args);
  const parsed = schema.safeParse(data);
  return !error && parsed.success ? parsed.data : null;
}

export async function getClubAdminMember(context: AdminContext, id: string) {
  if (context.test) return fixtureMember(context, id);
  return fetchClub(context, member, "khairyat_club_admin_member", { p_member: id });
}

export async function getClubAdminOverview(context: AdminContext) {
  if (context.test) return overview.parse({
    members: 24, eligible: 8, requests: 38, accepted: 25, declined: 8, ignored: 5, opened: 22,
    finished: 20, noShows: 2, kept: 13, ghosted: 7, reports: 2, sanctions: 1,
    hours: [{ hour: 19, total: 11 }, { hour: 20, total: 7 }, { hour: 18, total: 4 }],
    countries: [{ country_code: "GB", total: 12 }, { country_code: "CA", total: 9 }, { country_code: "PK", total: 6 }],
  });
  return fetchClub(context, overview, "khairyat_club_admin_overview", { p_now: context.now.toISOString() });
}

export async function getClubAdminReports(context: AdminContext, id: string | null) {
  if (context.test) {
    const action = testState.clubReviewActions?.get(context.testKey);
    const resolved = action?.report === sampleReport;
    const entry = { id: sampleReport, reason: "harassment", status: resolved ? action.operation === "dismiss" ? "dismissed" : "actioned" : "open",
      source: "ghost_room", created_at: sampleAt, letter: "A", country_code: "GB", total: 2 };
    return reports.parse({
      queue: resolved ? [] : [entry],
      detail: id === sampleReport ? { ...entry, details: null, note: resolved ? action.note : null,
        transcript: [{ own: false, text: "This line was included with the report." }, { own: true, text: "Please stop." }],
        reporter: fixtureMember(context, reporterId), reported: fixtureMember(context, sampleId),
      } : null,
    });
  }
  return fetchClub(context, reports, "khairyat_club_admin_reports", { p_report: id });
}

export async function getClubAdminFlags(context: AdminContext) {
  if (context.test) return flags.parse([{ user_id: sampleId, letter: "A", country_code: "GB",
    reasons: [{ kind: "timezone", count: 1 }, { kind: "reports", count: 2 }, { kind: "filters", count: 6 }] }]);
  return fetchClub(context, flags, "khairyat_club_admin_flags", { p_now: context.now.toISOString() });
}

export async function getClubAdminBoard(context: AdminContext, week: string | null) {
  if (context.test) {
    const action = testState.clubReviewActions?.get(context.testKey);
    return board.parse({
      week: week ?? liveWeek, live: !week, weeks: [archivedWeek],
      entries: [{ user_id: sampleId, letter: "A", country_code: "GB", rank: 1, kept_count: 8,
        badge: action?.operation === "grant-badge" || Boolean(week && action?.operation !== "remove-badge") },
      { user_id: reporterId, letter: "B", country_code: "CA", rank: 2, kept_count: 5, badge: false }]
        .filter((entry) => action?.operation !== "remove-entry" || entry.user_id !== sampleId),
    });
  }
  return fetchClub(context, board, "khairyat_club_admin_board", { p_now: context.now.toISOString(), p_week: week });
}

export function recordTestClubModeration(context: Extract<AdminContext, { test: true }>, memberId: string | null,
  report: string | null, operation: ClubModeration, note: string, days: number | null) {
  if (memberId !== sampleId && operation !== "dismiss") return false;
  const actions = (testState.clubReviewActions ??= new Map());
  if (report && (report !== sampleReport || actions.get(context.testKey)?.report === report)) return false;
  actions.set(context.testKey, { operation, note, days, report });
  return true;
}
