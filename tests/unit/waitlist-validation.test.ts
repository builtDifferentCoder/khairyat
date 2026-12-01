import { describe, expect, it } from "vitest";
import { toE164 } from "@/lib/phone";
import { fieldErrors, MESSAGES, waitlistFields } from "@/lib/waitlist-schema";

const valid = {
  name: "Ayesha Khan",
  email: "Ayesha@Example.com ",
  whatsapp: "+971 50 123 4567",
  country: "UAE",
  city: "Lahore",
};

describe("waitlist validation", () => {
  it("accepts a valid sign-up and normalises the email", () => {
    const result = waitlistFields.safeParse(valid);
    expect(result.success).toBe(true);
    expect(result.data?.email).toBe("ayesha@example.com");
  });

  it("reports one message per missing field", () => {
    const result = waitlistFields.safeParse({ name: " ", email: "nope", whatsapp: "abc", country: "Mars", city: "" });
    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toEqual({
      name: MESSAGES.name,
      email: MESSAGES.email,
      whatsapp: MESSAGES.whatsapp,
      country: MESSAGES.country,
      city: MESSAGES.city,
    });
  });

  it("only allows the countries from content.md", () => {
    for (const country of ["Pakistan", "UAE", "Saudi Arabia", "UK", "USA", "Canada", "Other"]) {
      expect(waitlistFields.safeParse({ ...valid, country }).success).toBe(true);
    }
  });
});

describe("toE164", () => {
  it("keeps international numbers", () => {
    expect(toE164("+971 50 123 4567")).toBe("+971501234567");
    expect(toE164("+44 7911 123456", "Other")).toBe("+447911123456");
  });

  it("reads local numbers in the payer's country", () => {
    expect(toE164("0300 1234567", "Pakistan")).toBe("+923001234567");
    expect(toE164("07911 123456", "UK")).toBe("+447911123456");
    expect(toE164("(415) 555-2671", "USA")).toBe("+14155552671");
  });

  it("treats a 00 prefix as +", () => {
    expect(toE164("0092 300 1234567")).toBe("+923001234567");
  });

  it("rejects invalid numbers", () => {
    expect(toE164("12345", "Pakistan")).toBeNull();
    expect(toE164("0300 1234567")).toBeNull(); // local number with no country to read it in
  });
});
