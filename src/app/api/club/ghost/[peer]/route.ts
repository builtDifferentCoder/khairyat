import { limitedText } from "@/lib/security";
import { z } from "zod";
import { getClubContext } from "@/lib/club/data";
import { ghostNow, ghostRealtimeToken, readGhostState, relayGhostEvent } from "@/lib/club/ghost-data";
import { fixtureGhost } from "@/lib/club/ghost-fixture";
import { ghostRelayInput } from "@/lib/club/ghost-model";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request, { params }: RouteContext<"/api/club/ghost/[peer]">) {
  const [context, { peer }] = await Promise.all([getClubContext(), params]);
  if (!context || !z.uuid().safeParse(peer).success) return new Response(null, { status: 404, headers });
  const query = new URL(request.url).searchParams;
  const now = await ghostNow(context);
  if (query.has("token")) {
    const room = z.uuid().safeParse(query.get("token"));
    const token = room.success ? await ghostRealtimeToken(context, peer, room.data, now) : null;
    return token ? Response.json({ token }, { headers }) : new Response(null, { status: 404, headers });
  }
  const state = await readGhostState(context, peer, now);
  if (!state) return new Response(null, { status: 404, headers });
  if (context.test) {
    const events = fixtureGhost(context.user.id, peer, +now)?.room.events ?? [];
    const offset = Number(query.get("after"));
    return Response.json({ state, events: events.slice(Number.isSafeInteger(offset) && offset >= 0 ? offset : 0), offset: events.length }, { headers });
  }
  return Response.json({ state }, { headers });
}

export async function POST(request: Request, { params }: RouteContext<"/api/club/ghost/[peer]">) {
  const origin = request.headers.get("origin");
  if ((origin && origin !== new URL(request.url).origin) || !request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 403, headers });
  }
  if (Number(request.headers.get("content-length")) > 4_096) return new Response(null, { status: 413, headers });
  const [context, { peer }, content] = await Promise.all([getClubContext(), params, limitedText(request, 4096)]);
  if (!context || !z.uuid().safeParse(peer).success) return new Response(null, { status: 404, headers });
  if (content === null) return new Response(null, { status: 413, headers });
  try {
    const input = ghostRelayInput.safeParse(JSON.parse(content));
    if (!input.success) return Response.json({ status: "invalid" }, { status: 400, headers });
    const status = await relayGhostEvent(context, peer, input.data, await ghostNow(context));
    return Response.json({ status }, { status: { sent: 200, closed: 404, limit: 429, retry: 503 }[status], headers });
  } catch {
    return Response.json({ status: "invalid" }, { status: 400, headers });
  }
}
