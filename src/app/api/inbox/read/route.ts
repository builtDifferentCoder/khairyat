import { limitedJson } from "@/lib/security";
import { z } from "zod";
import { markRead } from "@/lib/checkin/feed";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, {status:403});
  const parsed = z.object({id:z.uuid()}).safeParse(await limitedJson(request));
  if (!parsed.success) return new Response(null, {status:400});
  return new Response(null, {status:await markRead(parsed.data.id) ? 204 : 401});
}
