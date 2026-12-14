"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getClubContext } from "@/lib/club/data";
import { publishGhostOutcome } from "@/lib/club/ghost-broadcast";
import { ghostNow, readBuddyMessages, readGhostState } from "@/lib/club/ghost-data";
import { fixtureGhost, fixtureGhostEnter } from "@/lib/club/ghost-fixture";
import { buddyMessages, buddyText, buddyTranscript, clubReportReason, ghostChoice, ghostReportTime, ghostTranscript } from "@/lib/club/ghost-model";

const operation = z.discriminatedUnion("type", [
  z.object({ type: z.literal("enter") }).strict(),
  z.object({ type: z.literal("choose"), option: ghostChoice }).strict(),
  z.object({ type: z.literal("block") }).strict(),
  z.object({ type: z.literal("report"), source: z.enum(["ghost_room", "buddy_chat"]), reason: clubReportReason,
    transcript: z.union([ghostTranscript, buddyTranscript]).optional() }).strict(),
]);

export async function recordGhostFilter(room: string, sender: string) {
  if (!z.uuid().safeParse(room).success || !z.uuid().safeParse(sender).success) return;
  const context = await getClubContext();
  if (!context || context.test) return;
  await context.db.rpc("khairyat_club_admin_filter_count", {
    p_user: context.user.id, p_room: room, p_sender: sender, p_now: new Date().toISOString(),
  });
}

export async function actInGhostRoom(peer: string, data: unknown) {
  const action = operation.safeParse(data);
  if (!action.success || !z.uuid().safeParse(peer).success) return { status: "unavailable" } as const;
  const context = await getClubContext();
  if (!context) return { status: "unavailable" } as const;
  const now = await ghostNow(context);
  const input = action.data;
  if (input.type === "report" && input.source === "ghost_room" && !ghostTranscript.optional().safeParse(input.transcript).success) {
    return { status: "unavailable" } as const;
  }
  if (context.test) {
    const fixture = fixtureGhost(context.user.id, peer, +now);
    if (!fixture) return { status: "unavailable" } as const;
    if (input.type === "block") {
      fixture.room.blocked = true;
      fixture.room.events = [];
      return { status: "blocked" } as const;
    }
    if (input.type === "report") {
      if (input.source === "buddy_chat" && fixture.room.phase !== "kept") return { status: "unavailable" } as const;
      const expired = fixture.room.finished !== null && +now >= fixture.room.finished + ghostReportTime;
      fixture.room.reports.push({ reason: input.reason, transcript: expired ? undefined : input.transcript });
      return { status: "reported" } as const;
    }
    if (input.type === "enter") fixtureGhostEnter(fixture, +now);
    if (input.type === "choose" && fixture.room.phase === "decide" && !fixture.room.choices.has(fixture.player)) {
      fixture.room.choices.set(fixture.player, input.option);
    }
    return { status: "saved", state: await readGhostState(context, peer, now) } as const;
  }

  const member = { p_user: context.user.id, p_public: peer };
  const timed = { ...member, p_now: now.toISOString() };
  if (input.type === "block") {
    const { data, error } = await context.db.rpc("khairyat_club_respond", { ...member, p_action: "block", p_reason: null });
    return { status: !error && data === "blocked" ? "blocked" : "unavailable" } as const;
  }
  if (input.type === "report") {
    const { data, error } = await context.db.rpc("khairyat_ghost_report", {
      ...timed, p_source: input.source, p_reason: input.reason, p_transcript: input.transcript?.length ? input.transcript : null,
    });
    return { status: !error && data === true ? "reported" : "unavailable" } as const;
  }
  const result = input.type === "enter" ? await context.db.rpc("khairyat_ghost_enter", timed) :
    await context.db.rpc("khairyat_ghost_choose", { ...timed, p_choice: input.option });
  if (result.error || result.data === null || result.data === "unavailable") return { status: "unavailable" } as const;
  if (result.data === "limit") return { status: "limit" } as const;
  if (input.type === "choose") await publishGhostOutcome(result.data);
  return { status: "saved", state: await readGhostState(context, peer, await ghostNow(context)) } as const;
}

const buddyAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("send"), text: buddyText }).strict(),
  z.object({ type: z.literal("delete"), message: z.uuid() }).strict(),
]);

export async function changeBuddyChat(peer: string, input: unknown) {
  const action = buddyAction.safeParse(input);
  if (!action.success || !z.uuid().safeParse(peer).success) return null;
  const context = await getClubContext();
  if (!context) return null;
  const message = action.data;
  if (context.test) {
    const now = await ghostNow(context);
    const fixture = fixtureGhost(context.user.id, peer, +now);
    if (!fixture || fixture.room.phase !== "kept" || fixture.room.blocked) return null;
    if (message.type === "send") fixture.room.messages.push({ id: randomUUID(), body: message.text, sentAt: now.toISOString(), player: fixture.player });
    else fixture.room.messages = fixture.room.messages.filter(({ id, player }) => id !== message.message || player !== fixture.player);
    return readBuddyMessages(context, peer, now);
  }
  const { data, error } = await context.db.rpc("khairyat_ghost_buddy", {
    p_user: context.user.id, p_public: peer, p_action: message.type,
    p_body: message.type === "send" ? message.text : null, p_message: message.type === "delete" ? message.message : null,
  });
  const messages = buddyMessages.safeParse(data);
  return error || !messages.success ? null : messages.data;
}

export async function inviteBuddy(peer: string) {
  if (!z.uuid().safeParse(peer).success) return "unavailable";
  const context = await getClubContext();
  if (!context) return "unavailable";
  if (context.test) return await readBuddyMessages(context, peer, await ghostNow(context)) ? "saved" : "unavailable";
  const { data, error } = await context.db.rpc("khairyat_ghost_invite_buddy", { p_user: context.user.id, p_public: peer });
  return !error && (data === "saved" || data === "limit") ? data : "unavailable";
}
