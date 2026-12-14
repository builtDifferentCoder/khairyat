import { randomUUID } from "node:crypto";
import { clubFixture } from "./fixture";
import { ghostChatTime, ghostDecideTime, ghostEntryTime, type BuddyMessage, type GhostRoomState, type GhostWireEvent } from "./ghost-model";

export const fixtureGhostA = "33000000-1234-4000-a000-000000000002";
export const fixtureGhostB = "33000000-1234-4000-a000-000000000001";
const people = {
  a: { publicId: fixtureGhostA, letter: "H", country: "PK", name: "Hana" },
  b: { publicId: fixtureGhostB, letter: "M", country: "CA", name: "Maya" },
};

type Player = keyof typeof people;
type FixtureNote = Omit<BuddyMessage, "own"> & { player: Player };
type Fixture = {
  room: string;
  opened: number;
  entered: Set<Player>;
  choices: Map<Player, "keep" | "ghost">;
  ends: number | null;
  finished: number | null;
  phase: GhostRoomState["phase"];
  blocked: boolean;
  retry: boolean;
  events: GhostWireEvent[];
  sentAt: Record<Player, number[]>;
  messages: FixtureNote[];
  reports: unknown[];
};

const env = globalThis as typeof globalThis & { khairyatGhostTests?: Map<string, Fixture> };
const iso = (ms: number | null) => ms === null ? null : new Date(ms).toISOString();

function phaseFixture(mode: string, now: number): Fixture {
  const phase = ["live", "decide", "kept", "ghosted", "paused", "expired"].includes(mode) ? mode as Fixture["phase"] : "ready";
  const started = phase === "live" || phase === "decide";
  return { room: randomUUID(), opened: now, entered: new Set<Player>(started ? ["a", "b"] : []), choices: new Map(),
    ends: started ? now + (phase === "live" ? 186_000 : -1000) : null,
    finished: phase === "kept" || phase === "ghosted" ? now : null,
    phase, blocked: false, retry: false, events: [], sentAt: { a: [], b: [] }, messages: [], reports: [] };
}

export function fixtureGhost(user: string, target: string, now: number) {
  const actor = /^test-ghost-([ab])-([a-z0-9-]+)@example\.test$/.exec(user);
  const preview = /^test-audit-ghost-(ready|live|decide|kept|ghosted|paused|expired|report|buddy)-/.exec(user)?.[1];
  const player: Player = actor?.[1] === "b" ? "b" : "a";
  const other: Player = player === "a" ? "b" : "a";
  const self = people[player];
  const peer = people[other];
  if ((!actor && !preview) || target !== peer.publicId) return null;
  const map = env.khairyatGhostTests ??= new Map<string, Fixture>();
  const key = actor?.[2] ?? user;
  const room = map.get(key) ?? phaseFixture(preview === "report" ? "live" : preview === "buddy" ? "kept" : preview ?? "ready", now);
  map.set(key, room);
  if (actor && !clubFixture(key).settings.ghost_room_enabled && (room.phase === "ready" || room.phase === "live" || room.phase === "decide")) {
    room.phase = "paused";
    room.events = [];
  }
  if (room.phase === "ready" && now >= room.opened + ghostEntryTime) {
    if (room.retry) room.phase = "expired";
    else {
      room.retry = true;
      room.room = randomUUID();
      room.opened = now;
      room.entered.clear();
    }
  }
  if (room.phase === "live" && room.ends !== null && now >= room.ends) room.phase = "decide";
  if (room.phase === "decide" && room.ends !== null && (now >= room.ends + ghostDecideTime || room.choices.size === 2)) {
    room.phase = room.choices.get("a") === "keep" && room.choices.get("b") === "keep" ? "kept" : "ghosted";
    room.finished = Math.min(now, room.ends + ghostDecideTime);
    room.events = [];
  }
  return { room, player, self, peer, preview };
}

export function fixtureGhostState(session: NonNullable<ReturnType<typeof fixtureGhost>>): GhostRoomState | null {
  const { room, player, self, peer } = session;
  if (room.blocked) return null;
  const hasRoom = room.phase === "ready" || room.phase === "live" || room.phase === "decide";
  return { phase: room.phase, room: hasRoom ? room.room : null, opensUntil: hasRoom ? iso(room.opened + ghostEntryTime) : null,
    endsAt: hasRoom ? iso(room.ends) : null, decideUntil: hasRoom && room.ends !== null ? iso(room.ends + ghostDecideTime) : null,
    finishedAt: iso(room.finished), entered: room.entered.has(player), chosen: room.choices.has(player),
    self: { publicId: self.publicId, letter: self.letter }, peer: { publicId: peer.publicId, letter: peer.letter, country: peer.country },
    ...(room.phase === "kept" ? { firstName: peer.name } : {}) };
}

export function fixtureGhostEnter(session: NonNullable<ReturnType<typeof fixtureGhost>>, now: number) {
  const { room, player } = session;
  if (room.phase === "ready") {
    room.entered.add(player);
    if (room.entered.size === 2) {
      room.phase = "live";
      room.ends = now + ghostChatTime;
    }
  }
  return room.phase;
}
