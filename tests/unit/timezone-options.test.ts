import { describe, expect, it } from "vitest";
import { matchZone, zoneOptions } from "@/lib/checkin/timezone-options";

describe("timezone picker", () => {
  const winter = new Date("2026-01-15T12:00:00Z");

  it("keeps each supported IANA identifier and the detected value", () => {
    const options = zoneOptions("UTC", "Asia/Karachi", winter);
    expect(options[0]?.value).toBe("Asia/Karachi");
    expect(options.map(({ value }) => value).sort()).toEqual(["UTC", ...Intl.supportedValuesOf("timeZone")].sort());
  });

  it("finds Pakistan by city, country and abbreviation", () => {
    const options = zoneOptions("UTC", "UTC", winter);
    const karachi = options.find(({ value }) => value === "Asia/Karachi")!;
    expect(karachi).toMatchObject({ city: "Karachi", country: "Pakistan", abbreviation: "PKT", offset: "GMT+5" });
    for (const query of ["Karachi", "pakistan", "PKT", "  pakistan   pkt ", "Lahore"]) {
      expect(matchZone(karachi, query)).toBe(true);
    }
    expect(matchZone(karachi, "Europe")).toBe(false);
  });

  it("uses seasonal offsets and abbreviations", () => {
    const value = "America/Toronto";
    const summer = new Date("2026-07-15T12:00:00Z");
    expect(zoneOptions(value, "UTC", winter).find((option) => option.value === value))
      .toMatchObject({ country: "Canada", abbreviation: "EST", offset: "GMT-5" });
    expect(zoneOptions(value, "UTC", summer).find((option) => option.value === value))
      .toMatchObject({ country: "Canada", abbreviation: "EDT", offset: "GMT-4" });
  });
});
