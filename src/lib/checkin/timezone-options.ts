import { getCountryCode, getTimeZones } from "@vvo/tzdb";

export type ZoneOption = {
  value: string;
  city: string;
  country: string;
  abbreviation: string;
  offset: string;
  search: string;
};

function searchable(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function offsetLabel(minutes: number) {
  if (!minutes) return "GMT";
  const absolute = Math.abs(minutes);
  const rest = absolute % 60;
  return `GMT${minutes < 0 ? "-" : "+"}${Math.floor(absolute / 60)}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`;
}

function browserOffset(value: string, now: Date) {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value, timeZoneName: "shortOffset" }).formatToParts(now)
      .find(({ type }) => type === "timeZoneName")?.value ?? "";
  } catch {
    return "";
  }
}

export function zoneOptions(current: string, detected: string, now = new Date()): ZoneOption[] {
  const byName = new Map(getTimeZones({ includeUtc: true, date: now })
    .flatMap((zone) => zone.group.map((name) => [name, zone] as const)));
  const countries = new Intl.DisplayNames("en", { type: "region" });
  return [...new Set(["UTC", ...Intl.supportedValuesOf("timeZone"), current, detected])].map((value) => {
    const zone = byName.get(value);
    const city = value.split("/").at(-1)?.replaceAll("_", " ") ?? value;
    const code = getCountryCode(value);
    const country = code ? countries.of(code) ?? code : zone?.countryName ?? "";
    const abbreviation = zone?.currentAbbreviation ?? "";
    const offset = zone ? offsetLabel(zone.currentTimeOffsetInMinutes) : browserOffset(value, now);
    return {
      value, city, country, abbreviation, offset,
      search: searchable([city, value, country, code, abbreviation, zone?.abbreviation, zone?.dstAbbreviation,
        zone?.mainCities.join(" "), zone?.group.join(" ").replaceAll("_", " ")].join(" ")),
    };
  }).sort((a, b) => Number(b.value === detected) - Number(a.value === detected) || a.city.localeCompare(b.city));
}

export function matchZone(option: ZoneOption, query: string) {
  return searchable(query).trim().split(/\s+/).every((term) => option.search.includes(term));
}
