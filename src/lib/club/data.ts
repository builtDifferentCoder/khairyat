import { getCountryCode } from "@vvo/tzdb";
import { headers } from "next/headers";
import { cache } from "react";
import { getSession } from "@/lib/auth/session";
import { testAuthEnabled, testNow } from "@/lib/auth/test-mode";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { clubFixture } from "./fixture";
import { fixtureGhost } from "./ghost-fixture";
import { type ClubView, connectionCountry, defaultClubSettings, directoryMember, settingsShape } from "./model";

export const getClubSettings = cache(async () => {
  const db = createSupabaseAdminClient();
  if (!db) return null;
  const { data, error } = await db.from("app_settings").select("*").eq("singleton", true).maybeSingle();
  if (error || !data) return null;
  return settingsShape.parse(data);
});

export const getClubContext = cache(async () => {
  const [session, request] = await Promise.all([getSession(), headers()]);
  if (!session?.user.emailVerified) return null;
  const user = session.user;
  const host = request.get("host");
  if (testAuthEnabled(process.env, host)) {
    return {
      user, test: true as const, now: testNow(process.env, host) ?? new Date(),
      settings: clubFixture(user.id).settings, detected: null,
    };
  }
  const db = createSupabaseAdminClient();
  const settings = await getClubSettings();
  return db ? {
    user, db, test: false as const, settings: settings ?? defaultClubSettings, now: new Date(),
    detected: connectionCountry(request, process.env.VERCEL === "1"),
  } : null;
});

export const showClubNavigation = cache(async () => {
  const [session, request] = await Promise.all([getSession(), headers()]);
  if (!session) return false;
  if (testAuthEnabled(process.env, request.get("host"))) {
    return /^test-(?:club-|ghost-|audit-ghost-|audit-invites-watching-|audit-club-|audit-speed@|audit-(?:today|people|looking-out-for|settings)-club-)/.test(session.user.id);
  }
  return (await getClubSettings())?.club_enabled === true;
});

export async function clubOverview(context: NonNullable<Awaited<ReturnType<typeof getClubContext>>>, cursor: string | null, view: ClubView) {
  if (context.test) {
    const fixture = clubFixture(context.user.id);
    return {
      accepted: fixture.accepted, joined: fixture.joined, active: fixture.joined,
      members: fixture.directory.flatMap((member) => {
        const room = fixtureGhost(context.user.id, member.public_id, +context.now)?.room;
        if (!room) return [member];
        if (room.blocked) return [];
        const state = room.phase === "kept" || room.phase === "ghosted" ? room.phase : room.phase === "live" ? "in_room" : member.pair_state;
        return [{ ...member, pair_state: state, can_request: false, incoming: state === "requested" && member.incoming }];
      })
        .filter(({ pair_state }) => view === "everyone" || view === "buddies" && pair_state === "kept" ||
          view === "requests" && (pair_state === "requested" || pair_state === "ready" || pair_state === "in_room"))
        .map((member) => directoryMember.parse(member)), next: null,
    };
  }
  const user = context.user.id;
  const [contacts, membership, active] = await Promise.all([
    context.db.rpc("khairyat_club_person_count", { p_user: user }),
    context.db.from("club_members").select("public_id").eq("user_id", user).maybeSingle(),
    context.db.rpc("khairyat_club_active", { p_user: user }),
  ]);
  if (contacts.error || membership.error || active.error) throw new Error("Club membership unavailable");
  const base = { accepted: Number(contacts.data), joined: Boolean(membership.data), active: active.data === true };
  if (!base.active) return { ...base, members: [], next: null };
  const items = await context.db.rpc("khairyat_club_directory", { p_user: user, p_after: cursor, p_view: view });
  if (items.error) throw new Error("Club directory unavailable");
  const records = directoryMember.array().parse(items.data);
  const members = records.slice(0, 24);
  return { ...base, members, next: records.length > 24 ? members.at(-1)?.public_id ?? null : null };
}

export async function recordClubSignIn(user: string, signedInAt: string | undefined, request: Headers) {
  const db = createSupabaseAdminClient();
  if (!db || !signedInAt) return;
  const { data } = await db.from("profiles").select("timezone").eq("user_id", user).maybeSingle();
  await db.rpc("khairyat_club_check_country", {
    p_user: user, p_checked: signedInAt, p_country: connectionCountry(request, process.env.VERCEL === "1"),
    p_zone: data?.timezone ? getCountryCode(data.timezone) ?? null : null,
  });
}
