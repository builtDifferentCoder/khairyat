"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminContext } from "@/lib/auth/admin";
import { getClubContext } from "@/lib/club/data";
import { clubFixture, fixtureClubAction, fixtureMembership } from "@/lib/club/fixture";
import { clubAction, clubJoin, clubLetter, clubStatus, type ClubResult, settingsShape } from "@/lib/club/model";

function clubResult(value: unknown): ClubResult {
  const parsed = clubStatus.safeParse(value);
  return { status: parsed.success ? parsed.data : "unavailable" };
}

export async function joinClub(_state: ClubResult, form: FormData): Promise<ClubResult> {
  const parsed = clubJoin.safeParse({ birth: form.get("birth"), rules: form.get("rules") });
  if (!parsed.success) return { status: "invalid" };
  try {
    const context = await getClubContext();
    if (!context) return { status: "unavailable" };
    if (context.test) {
      const result = fixtureMembership(context.user.id, parsed.data.birth, context.now);
      if (result === "saved") refresh();
      return { status: result };
    }
    const { data: profile, error: profileError } = await context.db.from("profiles")
      .select("display_name").eq("user_id", context.user.id).is("deleted_at", null).maybeSingle();
    if (profileError || !profile) return { status: "unavailable" };
    const { data, error } = await context.db.rpc("khairyat_club_join", {
      p_user: context.user.id, p_birth: parsed.data.birth, p_letter: clubLetter(profile.display_name),
      p_country: context.detected, p_rules: true,
    });
    if (error) return { status: "unavailable" };
    if (data === "saved") refresh();
    return clubResult(data);
  } catch {
    return { status: "unavailable" };
  }
}

export async function respondToClub(_state: ClubResult, form: FormData): Promise<ClubResult> {
  const parsed = clubAction.safeParse({
    member: form.get("member"), operation: form.get("operation"), reason: form.get("reason") ?? undefined,
  });
  if (!parsed.success || parsed.data.operation === "report" && !parsed.data.reason) return { status: "invalid" };
  const { member, operation, reason } = parsed.data;
  let result: ClubResult;
  try {
    const context = await getClubContext();
    if (!context) return { status: "unavailable" };
    if (context.test) {
      result = { status: fixtureClubAction(context.user.id, member, operation) };
    } else {
      const { data, error } = await context.db.rpc("khairyat_club_respond", {
        p_user: context.user.id, p_public: member, p_action: operation, p_reason: reason ?? null,
      });
      if (error) return { status: "unavailable" };
      result = clubResult(data);
    }
  } catch {
    return { status: "unavailable" };
  }
  if (operation === "accept" && result.status === "ready") redirect(`/club/ghost/${member}`);
  refresh();
  return result;
}

export async function saveClubSettings(_state: ClubResult, form: FormData): Promise<ClubResult> {
  const terms = z.string().max(16_000).safeParse(form.get("terms"));
  const count = (key: string) => /^\d+$/.test(String(form.get(key))) ? Number(form.get(key)) : NaN;
  const parsed = settingsShape.safeParse({
    club_enabled: form.get("club") === "on", ghost_room_enabled: form.get("rooms") === "on",
    requests_per_day: count("requests"), rooms_per_day: count("dailyRooms"),
    rerequest_after_days: count("days"), leaderboard_top_n_badge: count("badges"),
    blocked_terms: terms.success ? [...new Set(terms.data.split(/\r?\n/).map((line) => line.trim().toLowerCase()).filter(Boolean))] : null,
  });
  if (!parsed.success || form.get("confirm") !== "on") return { status: "invalid" };
  try {
    const admin = await getAdminContext();
    if (!admin) return { status: "unavailable" };
    const values = parsed.data;
    if (admin.test) {
      clubFixture(admin.testKey).settings = values;
    } else {
      const { error } = await admin.db.rpc("khairyat_club_settings", {
        p_actor: admin.user.id, p_email: admin.user.email,
        p_club: values.club_enabled, p_rooms: values.ghost_room_enabled,
        p_requests: values.requests_per_day, p_room_limit: values.rooms_per_day, p_days: values.rerequest_after_days,
        p_terms: values.blocked_terms, p_badges: values.leaderboard_top_n_badge,
      });
      if (error) {
        console.error("Club settings save failed", error.code);
        return { status: "unavailable" };
      }
    }
    refresh();
    return { status: "saved" };
  } catch {
    return { status: "unavailable" };
  }
}
