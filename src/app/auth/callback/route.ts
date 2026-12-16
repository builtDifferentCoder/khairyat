import { authOrigin } from "@/lib/security";
import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { chosenLocale, pageUrl } from "@/lib/auth/redirects";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "@/lib/auth/test-mode";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { CONNECT_COOKIE, readLink } from "@/lib/notifications/links";
import { recordClubSignIn } from "@/lib/club/data";

const OTP_TYPES: ReadonlyArray<EmailOtpType> = ["email", "magiclink", "signup"];

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = authOrigin(request.nextUrl.origin);
  const locale = chosenLocale(request.cookies);
  const toLogin = (error: string) => NextResponse.redirect(pageUrl(origin, locale, "/login", { error }));
  const isTest = testAuthEnabled(process.env, request.headers.get("host"));
  const connect = request.cookies.get(CONNECT_COOKIE)?.value;
  const pendingContact = connect && ((isTest && connect === "review") ||
    readLink(connect, "connect", process.env.ALERT_SIGNING_SECRET ?? "", Date.now()));
  const toLanding = () => {
    const response = NextResponse.redirect(pageUrl(origin, locale, pendingContact ? "/connect" : "/today"));
    return response;
  };

  if (isTest) {
    return testUserFromCookie(request.cookies.get(TEST_USER_COOKIE)?.value) ? toLanding() : toLogin("link");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return toLogin("unavailable");

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  if ((code?.length ?? 0) > 2048 || (tokenHash?.length ?? 0) > 2048) return toLogin("link");
  const result = code ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type && OTP_TYPES.includes(type) ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      : null;
  if (!result || result.error || !result.data.session || !result.data.user?.email) return toLogin("link");
  if (result.data.user.email_confirmed_at) {
    await createSupabaseAdminClient()?.rpc("khairyat_link_verified_contact", { p_viewer: result.data.user.id });
    await recordClubSignIn(result.data.user.id, result.data.user.last_sign_in_at, request.headers).catch(() => undefined);
  }
  return toLanding();
}
