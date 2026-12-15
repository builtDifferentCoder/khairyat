import { cache } from "react";
import { z } from "zod";
import { getAppContext, getWatchList } from "./store";
import { clubOverview, getClubContext, showClubNavigation } from "@/lib/club/data";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const invite = z.object({
  kind: z.enum(["person", "club"]), id: z.uuid(), name: z.string(), country: z.string().nullable(), direct: z.boolean().optional(),
});
const schema = z.object({ token: z.uuid(), topic: z.uuid(), requests: invite.array() });
const fixtures = globalThis as typeof globalThis & { inviteTokens?: Map<string, string> };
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
    if (!testTokens.has(user)) testTokens.set(user, "00000000-0000-4000-8000-000000000001");
    return { token: testTokens.get(user)!, topic: null, requests: [
      ...contact.filter(c => c.request).map(c => ({ kind: "person", direct: user.includes("-direct-"), name: c.name, id: c.person_id, country: null })),
      ...rooms.map(m => ({ kind: "club", direct: false, name: m.letter, id: m.public_id, country: m.country_code })),
    ] };
  }
  const result = await createSupabaseAdminClient()?.rpc("khairyat_inbox", { p_viewer: user });
  return result?.data ? schema.parse(result.data) : null;
});
