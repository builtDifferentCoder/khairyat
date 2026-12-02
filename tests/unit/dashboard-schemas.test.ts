import { describe, expect, it } from "vitest";
import {
  contactSchema,
  fieldErrors,
  loginSchema,
  normaliseTime,
  normaliseWhatsapp,
  parentSchema,
  planSchema,
  timingErrors,
  timingsSchema,
} from "@/lib/dashboard/schemas";

const parent = { name: "Ammi", whatsapp: "0300 1234567", language: "ur", timezone: "Asia/Karachi", checkin_time: "09:00" };

function errorsOf(schema: { safeParse: (v: unknown) => { success: boolean; error?: unknown } }, value: unknown) {
  const r = schema.safeParse(value);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return r.success ? {} : fieldErrors(r.error as any);
}

describe("loginSchema", () => {
  it("accepts and lowercases an email", () => {
    expect(loginSchema.parse({ email: "  Ayesha@Example.com " })).toEqual({ email: "ayesha@example.com" });
  });
  it.each(["", "ayesha", "ayesha@", "a b@example.com"])("rejects %j", (email) => {
    expect(loginSchema.safeParse({ email }).success).toBe(false);
  });
});

describe("planSchema", () => {
  it("accepts basic and family only", () => {
    expect(planSchema.safeParse({ plan: "basic" }).success).toBe(true);
    expect(planSchema.safeParse({ plan: "family" }).success).toBe(true);
    expect(errorsOf(planSchema, { plan: "gold" })).toEqual({ plan: "plan" });
  });
});

describe("parentSchema", () => {
  it("accepts a complete parent", () => {
    expect(parentSchema.safeParse(parent).success).toBe(true);
  });
  it("accepts a time with seconds from <input type=time>", () => {
    expect(parentSchema.safeParse({ ...parent, checkin_time: "09:00:00" }).success).toBe(true);
    expect(normaliseTime("09:00:00")).toBe("09:00");
  });
  it("returns an error code per field", () => {
    expect(
      errorsOf(parentSchema, { name: " ", whatsapp: "abc", language: "fr", timezone: "Mars/Base", checkin_time: "25:00" }),
    ).toEqual({ name: "name", whatsapp: "whatsapp", language: "language", timezone: "timezone", checkin_time: "time" });
  });
});

describe("normaliseWhatsapp", () => {
  it("reads numbers without a country code as Pakistani", () => {
    expect(normaliseWhatsapp("0300 1234567")).toBe("+923001234567");
  });
  it("keeps international numbers", () => {
    expect(normaliseWhatsapp("+44 7911 123456")).toBe("+447911123456");
  });
  it("rejects numbers that are too short", () => {
    expect(normaliseWhatsapp("0300 12")).toBeNull();
  });
});

describe("contactSchema", () => {
  it("allows an empty email (email is optional)", () => {
    expect(contactSchema.parse({ name: "Sara", whatsapp: "+447911123456", email: "" }).email).toBe("");
  });
  it("lowercases a given email and rejects a bad one", () => {
    expect(contactSchema.parse({ name: "Sara", whatsapp: "+447911123456", email: "Sara@Example.com" }).email).toBe(
      "sara@example.com",
    );
    expect(errorsOf(contactSchema, { name: "Sara", whatsapp: "+447911123456", email: "sara@" })).toEqual({
      email: "email",
    });
  });
});

describe("timings", () => {
  const ok = { reminder_after_min: "120", alert_after_min: "240", backup_after_min: "300" };

  it("coerces form strings to whole minutes", () => {
    expect(timingsSchema.parse(ok)).toEqual({ reminder_after_min: 120, alert_after_min: 240, backup_after_min: 300 });
  });
  it.each([
    ["below 15", { ...ok, reminder_after_min: "10" }],
    ["above 720", { ...ok, backup_after_min: "721" }],
    ["not whole", { ...ok, alert_after_min: "90.5" }],
    ["empty", { ...ok, alert_after_min: "" }],
  ])("rejects minutes %s", (_label, value) => {
    expect(timingsSchema.safeParse(value).success).toBe(false);
  });

  it("is fine when reminder < alert < backup", () => {
    expect(timingErrors({ reminder_after_min: 120, alert_after_min: 240, backup_after_min: 300 })).toEqual({});
  });
  it("flags the alert when it isn't after the reminder", () => {
    expect(timingErrors({ reminder_after_min: 240, alert_after_min: 240, backup_after_min: 300 })).toEqual({
      alert_after_min: "reminderBeforeAlert",
    });
  });
  it("flags the backup when it isn't after the family alert", () => {
    expect(timingErrors({ reminder_after_min: 60, alert_after_min: 300, backup_after_min: 200 })).toEqual({
      backup_after_min: "alertBeforeBackup",
    });
  });
});
