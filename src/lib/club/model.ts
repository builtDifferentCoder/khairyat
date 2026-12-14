import { z } from "zod";

const countries = new Set(`
  AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ
  CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR
  GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP
  KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT
  MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
  SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM
  US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW
`.trim().split(/\s+/));
const regionNames = new Intl.DisplayNames("en", { type: "region" });

export function connectionCountry(headers: Pick<Headers, "get">, onVercel: boolean) {
  if (!onVercel) return null;
  const value = headers.get("x-vercel-ip-country")?.trim().toUpperCase();
  return value && countries.has(value) ? value : null;
}

export function countryName(code: string | null) {
  return code && countries.has(code) ? regionNames.of(code) ?? null : null;
}

export function clubLetter(name: string) {
  return Array.from(name.normalize("NFC").trim().toLocaleUpperCase()).find((character) => /\p{L}/u.test(character)) ?? "X";
}

export const clubJoin = z.object({ birth: z.iso.date(), rules: z.literal("on") }).strict();
export const clubAction = z.object({
  member: z.uuid(),
  operation: z.enum(["request", "accept", "decline", "block", "report"]),
  reason: z.enum(["harassment", "contact", "money", "other"]).optional(),
}).strict();

export const pairState = z.enum(["requested", "declined", "ready", "in_room", "kept", "ghosted", "expired"]);
export const clubView = z.enum(["everyone", "buddies", "requests"]);
export type ClubView = z.infer<typeof clubView>;
export const directoryMember = z.object({
  public_id: z.uuid(),
  letter: z.string().refine((letter) => Array.from(letter).length === 1),
  country_code: z.string().nullable(),
  pair_state: pairState.nullable(),
  incoming: z.boolean(),
  can_request: z.boolean(),
  glowing: z.boolean(),
});
export type DirectoryMember = z.infer<typeof directoryMember>;

export const clubStatus = z.enum([
  "idle", "invalid", "unavailable", "locked", "underage", "paused", "limit",
  "saved", "requested", "declined", "ready", "blocked", "reported",
]);
export type ClubResult = { status: z.infer<typeof clubStatus> };

export const settingsShape = z.object({
  club_enabled: z.boolean(),
  ghost_room_enabled: z.boolean(),
  requests_per_day: z.number().int().min(1).max(100),
  rooms_per_day: z.number().int().min(1).max(50),
  rerequest_after_days: z.number().int().min(1).max(365),
  blocked_terms: z.array(z.string().min(1).max(80)).max(200),
  leaderboard_top_n_badge: z.number().int().min(0).max(20),
});
export type ClubSettings = z.infer<typeof settingsShape>;

export const defaultClubSettings: ClubSettings = {
  club_enabled: false, ghost_room_enabled: false,
  requests_per_day: 10, rooms_per_day: 5, rerequest_after_days: 30,
  blocked_terms: ["crypto", "bitcoin", "gift card", "western union", "send money", "wire transfer",
    "cash app", "onlyfans", "telegram", "whatsapp", "snap", "instagram"],
  leaderboard_top_n_badge: 3,
};
