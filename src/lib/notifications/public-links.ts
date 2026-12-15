import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { testAuthEnabled } from "@/lib/auth/test-mode";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { Checkin, Person, Profile } from "@/lib/checkin/types";
import { displayTime } from "@/lib/checkin/schedule";
import { CONNECT_COOKIE, hashLink, readLink } from "./links";
import type { SupabaseClient } from "@supabase/supabase-js";

type Contact = Person & { owner_id: string; invite_token_hash: string | null };
type Owner = Profile & { shared_phone: string | null };
type Item = Checkin & { resolved_at: string | null };
export type PublicLink = { person: Contact; owner: Owner; time: string; zone: string };
const samplePerson = "475ba7d6-a309-4400-ae2d-451fcb726a62";
const sampleCheckin = "b9257d23-d77c-4861-82d5-0601aa372d8a";

type Demo = { invitation: "invited" | "accepted" | "declined" | "removed"; resolved: boolean; linked: boolean };
const fixtures = globalThis as typeof globalThis & { khairyatLinkTests?: Map<string, Demo> };

async function demoContext() {
  if (!testAuthEnabled(process.env, (await headers()).get("host"))) return null;
  const name = (await cookies()).get("khairyat-e2e-links")?.value;
  if (!name || !/^[a-z0-9-]{1,128}$/.test(name)) return null;
  const map = (fixtures.khairyatLinkTests ??= new Map());
  if (!map.has(name)) map.set(name, {
    invitation: name.startsWith("accepted-") ? "accepted" : "invited",
    resolved: false,
    linked: name.startsWith("accepted-linked-"),
  });
  return map.get(name)!;
}

function demoLink(status: Contact["status"], linked = false): PublicLink {
  return {
    person: {
      id: samplePerson, owner_id: "ali", name: "Sara", email: "sara@example.test", status,
      relationship: "Friend", contact_user_id: linked ? "test-sara@example.test" : null,
      invited_at: "2026-12-12T08:00:00.000Z", invite_token_hash: null,
    },
    owner: {
      user_id: "ali", display_name: "Ali", timezone: "Europe/London", checkin_time: "09:00",
      reminder_after_minutes: 75, alert_after_minutes: 120, paused_until: null, shared_phone: "+442079460000",
    },
    time: "11:00", zone: "London",
  };
}

async function contactAndOwner(db: SupabaseClient, id: string) {
  const personResult = await db.from("people").select("*").eq("id", id).maybeSingle();
  if (personResult.error) throw personResult.error;
  const person = personResult.data as Contact | null;
  if (!person) return null;
  const ownerResult = await db.from("profiles").select("user_id,display_name,timezone,shared_phone,checkin_time,reminder_after_minutes,alert_after_minutes,paused_until").eq("user_id", person.owner_id).is("deleted_at", null).maybeSingle();
  if (ownerResult.error) throw ownerResult.error;
  const owner = ownerResult.data as Owner | null;
  if (!owner) return null;
  owner.display_name = owner.display_name.trim().split(/\s+/)[0];
  return { person, owner, zone: owner.timezone.split("/").at(-1)?.replaceAll("_", " ") || owner.timezone };
}

export async function getInvitation(token: string) {
  await connection();
  if (token === "review") {
    const demo = await demoContext();
    return demo?.invitation === "invited" ? { ...demoLink("invited"), test: demo, db: null } : null;
  }
  const proof = readLink(token, "invite", process.env.ALERT_SIGNING_SECRET ?? "", Date.now());
  const db = createSupabaseAdminClient();
  if (!proof || !db) return null;
  const link = await contactAndOwner(db, proof.person);
  if (link?.person.status !== "invited" || link.person.invite_token_hash !== hashLink(token) ||
      Date.parse(link.person.invited_at ?? "") !== Date.parse(proof.version)) return null;
  return { ...link, time: link.owner.checkin_time.slice(0, 5), test: null, db };
}

export async function getAlert(token: string) {
  await connection();
  if (token === "review" || token === "review-no-phone") {
    const demo = await demoContext();
    if (!demo) return null;
    const link = demoLink("accepted");
    if (token === "review-no-phone") link.owner.shared_phone = null;
    const row = { id: sampleCheckin, status: "missed", resolved_at: demo.resolved ? "2026-12-12T11:15:00Z" : null,
      checked_in_at: null };
    return { ...link, row, test: demo, db: null };
  }

  const proof = readLink(token, "alert", process.env.ALERT_SIGNING_SECRET ?? "", Date.now());
  const db = createSupabaseAdminClient();
  if (!proof || !db) return null;
  const link = await contactAndOwner(db, proof.person);
  if (link?.person.status !== "accepted") return null;
  const result = await db.from("checkins").select("*").eq("id", proof.checkin).eq("user_id", link.person.owner_id).maybeSingle();
  if (result.error) throw result.error;
  const row = result.data as Item | null;
  if (!row || (row.status !== "missed" && row.status !== "checked_in")) return null;
  return { ...link, row, time: displayTime(row.alert_at, link.owner.timezone), test: null, db };
}

export async function getConnectionInvite() {
  await connection();
  const token = (await cookies()).get(CONNECT_COOKIE)?.value;
  if (!token) return null;
  if (token === "review") {
    const demo = await demoContext();
    return demo?.invitation === "accepted" ? { ...demoLink("accepted", demo.linked), test: demo, db: null } : null;
  }
  const proof = readLink(token, "connect", process.env.ALERT_SIGNING_SECRET ?? "", Date.now());
  const db = createSupabaseAdminClient();
  if (!proof || !db) return null;
  const link = await contactAndOwner(db, proof.person);
  return link?.person.status === "accepted" ? { ...link, test: null, db } : null;
}

export async function getUnsubscribeLink(token: string) {
  await connection();
  if (token === "review") {
    const demo = await demoContext();
    return demo ? { ...demoLink(demo.invitation), test: demo, db: null } : null;
  }
  const proof = readLink(token, "unsubscribe", process.env.ALERT_SIGNING_SECRET ?? "", Date.now());
  const db = createSupabaseAdminClient();
  if (!proof || !db) return null;
  const link = await contactAndOwner(db, proof.person);
  return link ? { ...link, test: null, db } : null;
}
