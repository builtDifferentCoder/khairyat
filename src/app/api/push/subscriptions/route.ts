import { z } from "zod";
import { getAppContext } from "@/lib/checkin/store";
import { trustedPushEndpoint } from "@/lib/notifications/push";

const subscriptionSchema = z.object({
  endpoint: z.string().max(2048).refine(trustedPushEndpoint),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  }),
});

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = subscriptionSchema.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 400 });
  try {
    const app = await getAppContext();
    if (!app) return new Response(null, { status: 401 });
    const userAgent = request.headers.get("user-agent")?.slice(0, 400);
    await app.store.subscribe({ ...parsed.data, userAgent });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
