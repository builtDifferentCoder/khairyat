import { cookies } from "next/headers";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getClubContext } from "./data";
import { broadcastGhost, publishGhostOutcome } from "./ghost-broadcast";
import { fixtureGhost, fixtureGhostState } from "./ghost-fixture";
import { buddyMessages, ghostRoomState, type GhostRelayInput } from "./ghost-model";

export type GhostContext = NonNullable<Awaited<ReturnType<typeof getClubContext>>>;

export async function ghostNow(context?: GhostContext | null) {
  if (context?.test) {
    const value = Number((await cookies()).get("khairyat-ghost-clock")?.value);
    return new Date(Number.isFinite(value) && value > 0 && value <= 8.64e15 ? value : +context.now);
  }
  return new Date();
}

export async function readGhostState(context: GhostContext, peer: string, now: Date) {
  if (context.test) {
    const fixture = fixtureGhost(context.user.id, peer, +now);
    return fixture ? fixtureGhostState(fixture) : null;
  }
  const { data, error } = await context.db.rpc("khairyat_ghost_state", {
    p_user: context.user.id, p_public: peer, p_now: now.toISOString(),
  });
  if (error || !data) return null;
  const { notifyRoom, ...payload } = data;
  const state = ghostRoomState.safeParse(payload);
  if (state.success && notifyRoom) await publishGhostOutcome({ room: notifyRoom, phase: state.data.phase });
  return state.success ? state.data : null;
}

export async function ghostRealtimeToken(context: GhostContext, peer: string, room: string, now: Date) {
  if (context.test) return null;
  const state = await readGhostState(context, peer, now);
  if (state?.room !== room || state.phase !== "live" && state.phase !== "decide") return null;
  const client = await createSupabaseServerClient();
  const auth = await client?.auth.getSession();
  return auth?.data.session?.user.id === context.user.id ? auth.data.session.access_token : null;
}

export async function relayGhostEvent(context: GhostContext, peer: string, input: GhostRelayInput, now: Date) {
  if (context.test) {
    const fixture = fixtureGhost(context.user.id, peer, +now);
    if (!fixture || fixture.room.blocked || fixture.room.room !== input.room || fixture.room.phase !== "live") return "closed";
    if (input.event === "message") {
      const sentAt = fixture.room.sentAt[fixture.player].filter((sent) => sent > +now - 60_000);
      if (sentAt.length >= 20) return "limit";
      fixture.room.sentAt[fixture.player] = [...sentAt, +now];
    }
    const sender = fixture.self.publicId;
    fixture.room.events.push(input.event === "key" ? { event: "key", sender, body: input.body } :
      { event: "message", sender, body: input.body });
    return "sent";
  }
  const { data, error } = await context.db.rpc("khairyat_ghost_relay", {
    p_user: context.user.id, p_room: input.room, p_signal: input.event === "key", p_now: now.toISOString(),
  });
  if (error || !data) return "closed";
  if (data.limited === true) return "limit";
  const target = z.object({ sender: z.uuid(), endsAt: z.iso.datetime({ offset: true }) }).safeParse(data);
  if (!target.success) return "closed";
  const { sender, endsAt } = target.data;
  return await broadcastGhost(input.room, input.event, { sender, body: input.body }, Date.parse(endsAt)) ? "sent" : "retry";
}

export async function readBuddyMessages(context: GhostContext, peer: string, now: Date) {
  if (context.test) {
    const fixture = fixtureGhost(context.user.id, peer, +now);
    if (fixture?.room.phase !== "kept" || fixture.room.blocked) return null;
    return fixture.room.messages.map(({ player, ...message }) => ({ ...message, own: player === fixture.player }));
  }
  const { data, error } = await context.db.rpc("khairyat_ghost_buddy", { p_user: context.user.id, p_public: peer, p_action: "read" });
  const messages = buddyMessages.safeParse(data);
  return error || !messages.success ? null : messages.data;
}
