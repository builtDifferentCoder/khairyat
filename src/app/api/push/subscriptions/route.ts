import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { logAttempt } from "@/lib/notifications/deliver";
import { captureException } from "@sentry/nextjs";
import { z } from "zod";
import { getAppContext, PushEndpointConflict } from "@/lib/checkin/store";
import { pushChannel, trustedPushEndpoint } from "@/lib/notifications/push";
import { vapidConfiguration } from "@/lib/notifications/vapid";
import { SITE_NAME } from "@/lib/site";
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
  const parsed = subscriptionSchema.safeParse(await request.json().catch(() => null));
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
  const parsed = z.object({ endpoint }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return empty(400);
  try {
    const app = await getAppContext();
    if (!app?.session.user.emailVerified) return empty(401);
    const config = vapidConfiguration();
    if (!app.test && config.error) return empty(503);
    const subscription = await app.store.pushSubscription(parsed.data.endpoint);
    if (!subscription) return empty(404);
    if (!app.test && !config.error) {
      const db = createSupabaseAdminClient();
      const receipt = randomUUID();
      if (db) await logAttempt(db.from("push_deliveries").insert({
        id: receipt, user_id: app.session.user.id, kind: "test", result: "sending",
      }));
      try {
        await pushChannel(config).send({ subscription }, {
          title: SITE_NAME, body: messages.checkin.push.message, url: "/settings",
          idempotencyKey: "test:" + receipt, receipt, ttl: 60,
        });
      } catch (error) {
        if (db) await logAttempt(db.from("push_deliveries").update({ result: "failed", error: "transport" }).eq("id", receipt));
        throw error;
      }
      if (db) await logAttempt(db.from("push_deliveries").update({ result: "accepted" }).eq("id", receipt));
    }
    return empty(204);
  } catch (error) {
    const code = (error as { statusCode?: number })?.statusCode;
    if (code === 404 || code === 410) return empty(404);
    captureException(error, { tags: { push_step: "test" } });
    return empty(502);
  }
}
