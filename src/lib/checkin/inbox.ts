import { DAY_MS, hashLink } from "@/lib/notifications/links";
import { issueShare, validShare } from "./share-code";
import { cache } from "react";
import { z } from "zod";
import { getAppContext, getWatchList } from "./store";
import { clubOverview, getClubContext, showClubNavigation } from "@/lib/club/data";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const invite = z.object({
  kind: z.enum(["person", "club"]), id: z.uuid(), name: z.string(), country: z.string().nullable(), direct: z.boolean().optional(),
});
export const inviteCode = z.string().regex(/^[2-9A-HJ-NP-Za-km-z]{8}$/);
const saved = z.object({ id: z.uuid(), owner: z.uuid(), code: inviteCode, day: z.number().nullable(), hash: z.string(), name: z.string() });
const schema = z.object({ links: saved.array().default([]), token: inviteCode.or(z.uuid()), topic: z.uuid(), requests: invite.array() });
const fixtures = globalThis as typeof globalThis & { inviteTokens?: Map<string, string>; savedLinks?: Map<string, Set<string>> };
export const testLinks = fixtures.savedLinks ??= new Map<string, Set<string>>();
export const testTokens = fixtures.inviteTokens ??= new Map<string, string>();

export const inbox = cache(async () => {
  const app = await getAppContext();
  if (!app) return null;
  const user = app.session.user.id;
  if (app.test) {
    const contact = await getWatchList();
    const club = await showClubNavigation() && await getClubContext();
    const directory = club && await clubOverview(club, null, "requests");
    const rooms = directory && directory.joined ? directory.members.filter(m => m.incoming) : [];
    if (!testTokens.has(user)) testTokens.set(user, "7Kp2vQ9a");
    const links = Array.from(testLinks.get(user) ?? [], token => ({ token, id: token, name: "Hamza" }));
    return { links, token: testTokens.get(user)!, topic: null, requests: [
      ...contact.filter(c => c.request).map(c => ({ kind: "person", direct: user.includes("-direct-"), name: c.name, id: c.person_id, country: null })),
      ...rooms.map(m => ({ kind: "club", direct: false, name: m.letter, id: m.public_id, country: m.country_code })),
    ] };
  }
  const result = await createSupabaseAdminClient()?.rpc("khairyat_inbox", { p_viewer: user });
  if (!result?.data) return null;
  const data = schema.parse(result.data);
  const links = data.links.flatMap(({ id, code, owner, day, hash, name }) => {
    if (day !== null && !process.env.ALERT_SIGNING_SECRET) return [];
    const token = day === null ? code : issueShare(code, owner, day * DAY_MS);
    return hashLink(token) === hash && validShare(token, owner, +app.now) ? [{ id, name, token }] : [];
  });
  return { ...data, links, token: process.env.ALERT_SIGNING_SECRET ? issueShare(data.token,user,+app.now) : "" };
});
