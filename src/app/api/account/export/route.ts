import { visibleEmail } from "@/lib/auth/account";
import { getAppContext } from "@/lib/checkin/store";
import { accountData } from "@/lib/checkin/export";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Cross-Origin-Resource-Policy": "same-origin",
};

export async function GET(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403, headers });
  try {
    const app = await getAppContext();
    if (!app) return new Response(null, { status: 401, headers });
    const { id, email } = app.session.user;
    const data = app.test ? { profiles: [await app.store.profile()], checkins: await app.store.history(1000) }
      : await accountData(createSupabaseAdminClient()!, id);
    return Response.json({ exportedAt: app.now, email: visibleEmail(email), ...data }, {
      headers: { ...headers, "Content-Disposition": 'attachment; filename="khairyat-data.json"' },
    });
  } catch {
    return Response.json({ error: "Download unavailable. Please try again." }, { status: 503, headers });
  }
}
