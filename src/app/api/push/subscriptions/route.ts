import { limitedJson } from "@/lib/security";
import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { notifyDevices } from "@/lib/notifications/deliver";
import { captureException } from "@sentry/nextjs";
import { z } from "zod";
import { getAppContext, PushEndpointConflict } from "@/lib/checkin/store";
import { trustedPushEndpoint } from "@/lib/notifications/push";
import { vapidConfiguration } from "@/lib/notifications/vapid";
import messages from "../../../../../messages/en.json";

const endpoint = z.string().max(2048).refine(trustedPushEndpoint);
const subscriptionSchema = z.object({
  endpoint,
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  }),
});

function sameOrigin(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin;
}

const empty = (status: number) => new Response(null, { status });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return empty(403);
  const parsed = subscriptionSchema.safeParse(await limitedJson(request));
  if (!parsed.success) return empty(400);
  try {
    const app = await getAppContext();
    if (!app?.session.user.emailVerified) return empty(401);
    if (!app.test && vapidConfiguration().error) return empty(503);
    const userAgent = request.headers.get("user-agent")?.slice(0, 400);
    await app.store.subscribe({ ...parsed.data, userAgent });
    return empty(204);
  } catch (error) {
    if (error instanceof PushEndpointConflict) return empty(409);
    captureException(error, { tags: { push_step: "save" } });
    return empty(500);
  }
}

export async function PUT(request: Request) {
  if (!sameOrigin(request)) return empty(403);
  const parsed = z.object({ endpoint, checkOnly: z.boolean().optional() }).safeParse(await limitedJson(request));
  if (!parsed.success) return empty(400);
  try {
    const app = await getAppContext();
    if (!app?.session.user.emailVerified) return empty(401);
    const config = vapidConfiguration();
    if (!app.test && config.error) return empty(503);
    const subscription = await app.store.pushSubscription(parsed.data.endpoint);
    if (parsed.data.checkOnly) return Response.json({ registered: Boolean(subscription) });
    if (!subscription) return empty(404);
    if (!app.test && !config.error) {
      const db = createSupabaseAdminClient();
      if (!db) return empty(503);
      const result = await notifyDevices(db, app.session.user.id, {
        kind: "test", device: subscription, body: messages.checkin.push.message, url: "/settings",
        idempotencyKey: "test:" + randomUUID(), ttl: 60,
      });
      if (result !== "sent") return empty(502);
    }
    return empty(204);
  } catch (error) {
    const code = (error as { statusCode?: number })?.statusCode;
    if (code === 404 || code === 410) return empty(410);
    captureException(error, { tags: { push_step: "test" } });
    return empty(502);
  }
}
