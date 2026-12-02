import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildNewAccount } from "@/lib/dashboard/account";
import { createMemoryStore } from "@/lib/dashboard/memory-store";
import {
  addContactOp,
  addParentOp,
  choosePlanOp,
  deleteConfirmed,
  moveContactOp,
  removeContactOp,
  updateContactOp,
  updateParentOp,
} from "@/lib/dashboard/operations";
import type { DashboardStore } from "@/lib/dashboard/types";

// The operations run against the in-memory store (no Supabase), which mirrors the database rules.

const now = new Date("2026-12-02T10:30:00Z");

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

const parentFields = { name: "Ammi", whatsapp: "0300 1234567", language: "ur", timezone: "Asia/Karachi", checkin_time: "09:00" };
const timings = { reminder_after_min: "120", alert_after_min: "240", backup_after_min: "300" };

async function setup(plan: "basic" | "family" = "basic") {
  const user = { id: randomUUID(), email: `${randomUUID()}@example.test` };
  const store = createMemoryStore(user, now);
  await store.createAccount(buildNewAccount(user, "PK", now));
  await choosePlanOp(store, form({ plan }));
  return store;
}

async function withParent(store: DashboardStore) {
  await addParentOp(store, form(parentFields));
  return (await store.listParents())[0];
}

describe("dashboard operations", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("choosing a plan saves it", async () => {
    const store = await setup("family");
    expect((await store.getAccount())?.plan).toBe("family");
    expect(await choosePlanOp(store, form({ plan: "gold" }))).toMatchObject({ status: "invalid", errors: { plan: "plan" } });
  });

  it("adds a parent with E.164 number and default timings", async () => {
    const store = await setup();
    expect(await addParentOp(store, form(parentFields))).toMatchObject({ status: "saved" });
    const [p] = await store.listParents();
    expect(p).toMatchObject({
      name: "Ammi",
      whatsapp_number: "+923001234567",
      language: "ur",
      timezone: "Asia/Karachi",
      checkin_time: "09:00",
      reminder_after_min: 120,
      alert_after_min: 240,
      backup_after_min: 300,
    });
  });

  it("returns field errors and keeps what was typed", async () => {
    const store = await setup();
    const state = await addParentOp(store, form({ ...parentFields, whatsapp: "0300 12" }));
    expect(state).toMatchObject({ status: "invalid", errors: { whatsapp: "whatsapp" }, values: { name: "Ammi" } });
  });

  it("Basic: a second parent is refused with the limit", async () => {
    const store = await setup("basic");
    await withParent(store);
    const state = await addParentOp(store, form({ ...parentFields, name: "Abbu" }));
    expect(state).toMatchObject({ status: "error", problem: "limitParents", max: 1 });
    expect(await store.listParents()).toHaveLength(1);
  });

  it("Family: two parents are fine, a third is refused", async () => {
    const store = await setup("family");
    await withParent(store);
    expect(await addParentOp(store, form({ ...parentFields, name: "Abbu" }))).toMatchObject({ status: "saved" });
    expect(await addParentOp(store, form({ ...parentFields, name: "Nani" }))).toMatchObject({
      status: "error",
      problem: "limitParents",
      max: 2,
    });
  });

  it("updates timings only when reminder < alert < backup", async () => {
    const store = await setup();
    const p = await withParent(store);
    const bad = await updateParentOp(store, form({ ...parentFields, ...timings, alert_after_min: "60", parentId: p.id }));
    expect(bad).toMatchObject({ status: "invalid", errors: { alert_after_min: "reminderBeforeAlert" } });

    const good = await updateParentOp(
      store,
      form({ ...parentFields, checkin_time: "08:30", reminder_after_min: "60", alert_after_min: "180", backup_after_min: "240", parentId: p.id }),
    );
    expect(good).toMatchObject({ status: "saved" });
    expect((await store.listParents())[0]).toMatchObject({
      checkin_time: "08:30",
      reminder_after_min: 60,
      alert_after_min: 180,
      backup_after_min: 240,
    });
  });

  it("updating a parent that isn't yours reports not found", async () => {
    const store = await setup();
    await withParent(store);
    const state = await updateParentOp(store, form({ ...parentFields, ...timings, parentId: "someone-else" }));
    expect(state).toMatchObject({ status: "error", problem: "notFound" });
  });

  it("Basic: contacts are numbered in order and the third is refused", async () => {
    const store = await setup("basic");
    const p = await withParent(store);
    const add = (name: string) =>
      addContactOp(store, form({ parentId: p.id, name, whatsapp: "+447911123456", email: "" }));
    expect(await add("Sara")).toMatchObject({ status: "saved" });
    expect(await add("Bilal")).toMatchObject({ status: "saved" });
    expect(await add("Khalid")).toMatchObject({ status: "error", problem: "limitContacts", max: 2 });
    const contacts = (await store.listParents())[0].contacts;
    expect(contacts.map((c) => [c.name, c.escalation_order, c.email])).toEqual([
      ["Sara", 1, null],
      ["Bilal", 2, null],
    ]);
  });

  it("edits, reorders and removes contacts, keeping the order 1..n", async () => {
    const store = await setup("family");
    const p = await withParent(store);
    for (const name of ["Sara", "Bilal", "Khalid"]) {
      await addContactOp(store, form({ parentId: p.id, name, whatsapp: "+447911123456", email: "" }));
    }
    let contacts = (await store.listParents())[0].contacts;

    expect(
      await updateContactOp(store, form({ contactId: contacts[0].id, name: "Sara K", whatsapp: "+447911123457", email: "Sara@Example.com" })),
    ).toMatchObject({ status: "saved" });

    await moveContactOp(store, contacts[2].id, "up"); // Khalid above Bilal
    contacts = (await store.listParents())[0].contacts;
    expect(contacts.map((c) => c.name)).toEqual(["Sara K", "Khalid", "Bilal"]);
    expect(contacts[0].email).toBe("sara@example.com");

    await moveContactOp(store, contacts[0].id, "up"); // already first: no change
    await removeContactOp(store, contacts[1].id);
    contacts = (await store.listParents())[0].contacts;
    expect(contacts.map((c) => [c.name, c.escalation_order])).toEqual([
      ["Sara K", 1],
      ["Bilal", 2],
    ]);
  });

  it("delete needs the account email typed exactly (case and spaces ignored)", () => {
    expect(deleteConfirmed("ayesha@example.com", "ayesha@example.com")).toBe(true);
    expect(deleteConfirmed("  Ayesha@Example.com ", "ayesha@example.com")).toBe(true);
    expect(deleteConfirmed("ayesha@example.co", "ayesha@example.com")).toBe(false);
    expect(deleteConfirmed("", "ayesha@example.com")).toBe(false);
    expect(deleteConfirmed(null, "ayesha@example.com")).toBe(false);
  });

  it("a store failure becomes a friendly save error", async () => {
    const store = await setup();
    vi.spyOn(store, "addParent").mockRejectedValueOnce(new Error("network down"));
    expect(await addParentOp(store, form(parentFields))).toMatchObject({ status: "error", problem: "save" });
  });
});
