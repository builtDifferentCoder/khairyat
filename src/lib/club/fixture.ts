import { type ClubResult, type ClubSettings, type DirectoryMember, defaultClubSettings } from "./model";

type Fixture = {
  accepted: number;
  joined: boolean;
  directory: DirectoryMember[];
  settings: ClubSettings;
};
const fixtureGlobal = globalThis as typeof globalThis & { khairyatClubTests?: Map<string, Fixture> };

export function clubFixture(key: string) {
  const fixtures = fixtureGlobal.khairyatClubTests ??= new Map<string, Fixture>();
  const existing = fixtures.get(key);
  if (existing) return existing;
  const entries = [
    ["M", "CA", "requested"], ["L", "AE", "kept"], ["D", "GB", "requested"],
    ["B", "BR", null], ["W", "KE", "ghosted"], ["I", "ES", null],
    ["J", "US", null], ["K", "IN", "kept"], ["Z", "DE", null],
    ["S", "EG", null], ["A", "NG", null], ["E", "FR", null],
  ] as const;
  const fixture: Fixture = {
    accepted: key.includes("-locked") ? 0 : 1,
    joined: !key.includes("today-unlocked-") && !key.includes("join") && !key.includes("-locked"),
    settings: { ...defaultClubSettings, club_enabled: true, ghost_room_enabled: true },
    directory: key.includes("empty") ? [] : entries.map(([letter, country_code, pair_state], index) => ({
      public_id: `33000000-1234-4000-a000-${String(index + 1).padStart(12, "0")}`,
      letter, country_code, pair_state, incoming: index === 0, can_request: !pair_state, glowing: index === 1,
    })),
  };
  fixtures.set(key, fixture);
  return fixture;
}

export function fixtureMembership(key: string, birth: string, today: Date): ClubResult["status"] {
  const fixture = clubFixture(key);
  if (!fixture.settings.club_enabled) return "paused";
  if (fixture.accepted < 1) return "locked";
  const oldestPermitted = new Date(today);
  oldestPermitted.setUTCFullYear(oldestPermitted.getUTCFullYear() - 18);
  if (birth > oldestPermitted.toISOString().slice(0, 10)) return "underage";
  fixture.joined = true;
  return "saved";
}

export function fixtureClubAction(key: string, member: string, operation: string): ClubResult["status"] {
  const fixture = clubFixture(key);
  const target = fixture.directory.find(({ public_id }) => public_id === member);
  if (!target || !fixture.joined) return "unavailable";
  if (operation === "report") return "reported";
  if (operation === "block") {
    fixture.directory = fixture.directory.filter((entry) => entry !== target);
    return "blocked";
  }
  if (!fixture.settings.ghost_room_enabled || !fixture.settings.club_enabled) return "paused";
  if (operation === "request" && target.can_request) {
    Object.assign(target, { pair_state: "requested", can_request: false });
    return "requested";
  }
  if (target.incoming && (operation === "decline" || operation === "accept")) {
    const state = operation === "accept" ? "ready" : "declined";
    Object.assign(target, { pair_state: state, incoming: false });
    return state;
  }
  return "unavailable";
}
