import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { chosenLocale, pageUrl } from "@/lib/auth/redirects";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "@/lib/auth/test-mode";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const OTP_TYPES: ReadonlyArray<EmailOtpType> = ["email", "magiclink", "signup"];

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const locale = chosenLocale(request.cookies);
  const toLogin = (error: string) => NextResponse.redirect(pageUrl(origin, locale, "/login", { error }));
  const toLanding = () => NextResponse.redirect(pageUrl(origin, locale, "/today"));

  if (testAuthEnabled(process.env, request.headers.get("host"))) {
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
  return toLanding();
}
