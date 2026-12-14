import { z } from "zod";
import { getClubContext } from "@/lib/club/data";
import { ghostNow, readBuddyMessages } from "@/lib/club/ghost-data";

export async function GET(_request: Request, { params }: RouteContext<"/api/club/buddy/[peer]">) {
  const headers = { "Cache-Control": "private, no-store" };
  const [context, { peer }] = await Promise.all([getClubContext(), params]);
  if (!context || !z.uuid().safeParse(peer).success) return new Response(null, { status: 404, headers });
  const messages = await readBuddyMessages(context, peer, await ghostNow(context));
  return messages ? Response.json({ messages }, { headers }) : new Response(null, { status: 404, headers });
}
