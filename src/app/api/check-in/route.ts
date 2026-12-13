import { createAppStore } from "@/lib/checkin/store";
import { verifyPushCheckin } from "@/lib/notifications/push-token";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
  const now = new Date();
  const claims = token && verifyPushCheckin(token, process.env.ALERT_SIGNING_SECRET ?? "", now.getTime());
  if (!claims) return new Response(null, { status: 401 });
  const client = createSupabaseAdminClient();
  if (!client) return new Response(null, { status: 503 });
  try {
    const store = createAppStore(client, claims.user, now);
    const today = await store.today();
    if (today?.id !== claims.checkin) return new Response(null, { status: 404 });
    const result = await store.checkIn(claims.checkin);
    return new Response(null, { status: result ? 204 : 409 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
