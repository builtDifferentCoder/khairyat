import { describe, expect, it } from "vitest";
import { clubJoin, clubLetter, connectionCountry, countryName, directoryMember } from "@/lib/club/model";

describe("Club privacy and eligibility input", () => {
  it("only accepts validated country codes supplied by the deployment header", () => {
    expect(connectionCountry(new Headers({ "x-vercel-ip-country": "ca" }), true)).toBe("CA");
    expect(connectionCountry(new Headers({ "x-vercel-ip-country": "CA" }), false)).toBeNull();
    expect(connectionCountry(new Headers(), true)).toBeNull();
    expect(connectionCountry(new Headers({ "x-vercel-ip-country": "XX" }), true)).toBeNull();
    expect(connectionCountry(new Headers({ "x-vercel-ip-country": "CA, US" }), true)).toBeNull();
    expect(countryName("CA")).toBe("Canada");
  });

  it("rejects a submitted country and keeps the first letter only", () => {
    expect(clubJoin.safeParse({ birth: "2000-01-01", rules: "on", country: "US" }).success).toBe(false);
    expect(clubLetter("Alexandria Marguerite Fitzgerald Anderson")).toBe("A");
    expect(clubLetter(" Élodie")).toBe("É");
  });

  it("strips private information from the directory response", () => {
    const allowed = {
      public_id: "33000000-1234-4000-a000-000000000001", letter: "A", country_code: "CA",
      pair_state: null, incoming: false, can_request: true, glowing: false,
    };
    const extra = {
      user_id: "hidden", display_name: "Secret Name", email: "private@example.test", timezone: "Europe/London",
      birth_year: 2000, checkin_time: "09:00", streak: 25, city: "London",
    };
    expect(directoryMember.parse({ ...allowed, ...extra })).toEqual(allowed);
  });
});
