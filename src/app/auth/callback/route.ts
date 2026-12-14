import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { chosenLocale, pageUrl } from "@/lib/auth/redirects";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "@/lib/auth/test-mode";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { CONNECT_COOKIE, readLink } from "@/lib/notifications/links";
import { ADMIN_INTENT_COOKIE } from "@/lib/auth/admin";
import { recordClubSignIn } from "@/lib/club/data";

const OTP_TYPES: ReadonlyArray<EmailOtpType> = ["email", "magiclink", "signup"];

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const locale = chosenLocale(request.cookies);
  const forAdmin = request.cookies.get(ADMIN_INTENT_COOKIE)?.value === "1";
  const toLogin = (error: string) => NextResponse.redirect(pageUrl(origin, locale, forAdmin ? "/admin" : "/login", { error }));
  const isTest = testAuthEnabled(process.env, request.headers.get("host"));
  const connect = request.cookies.get(CONNECT_COOKIE)?.value;
  const pendingContact = connect && ((isTest && connect === "review") ||
    readLink(connect, "connect", process.env.ALERT_SIGNING_SECRET ?? "", Date.now()));
  const toLanding = () => {
    const response = NextResponse.redirect(pageUrl(origin, locale, forAdmin ? "/admin" : pendingContact ? "/connect" : "/today"));
    if (forAdmin) response.cookies.delete(ADMIN_INTENT_COOKIE);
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
