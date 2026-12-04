import { createServerClient } from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "./lib/auth/test-mode";
import { supabasePublicEnv } from "./lib/supabase/config";
import { DEFAULT_LOCALE, LOCALE_CODES } from "./i18n/locales";
import { LOCALE_COOKIE, routing } from "./i18n/routing";
import { hasAdminAccess } from "./lib/admin/access";
import { signedInPath } from "./lib/auth/redirects";

const intl = createMiddleware(routing);

function localeOf(pathname: string): string | null {
  return LOCALE_CODES.find((code) => pathname === `/${code}` || pathname.startsWith(`/${code}/`)) ?? null;
}

/** "/ur/dashboard" → "/dashboard" */
function withoutLocale(pathname: string, locale: string | null): string {
  if (!locale) return pathname;
  return pathname.slice(locale.length + 1) || "/";
}

function localized(locale: string | null, path: string): string {
  return locale && locale !== DEFAULT_LOCALE ? `/${locale}${path}` : path;
}

/**
 * Who is signed in, for routing decisions only. Also refreshes the Supabase session
 * cookies onto `response` (pages re-check the user themselves before showing data).
 */
async function routingSession(request: NextRequest, response: NextResponse, checkIdentity: boolean): Promise<{ isAdmin: boolean } | null> {
  if (testAuthEnabled(process.env, request.headers.get("host"))) {
    const user = testUserFromCookie(request.cookies.get(TEST_USER_COOKIE)?.value);
    return user ? { isAdmin: hasAdminAccess(user.email, process.env.E2E_ADMIN_OPS === "1") } : null;
  }
  const env = supabasePublicEnv();
  if (!env) return null;
  // No Supabase cookie at all: nobody is signed in, and no network call is needed.
  if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return null;
  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  if (checkIdentity) {
    // The login redirect needs a fresh user check so a revoked session can sign in again.
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    return user ? { isAdmin: hasAdminAccess(user.email, Boolean(user.email_confirmed_at)) } : null;
  }
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ? { isAdmin: false } : null;
}

function redirectKeepingCookies(request: NextRequest, from: NextResponse, path: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = "";
  const res = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) res.cookies.set(cookie);
  return res;
}

/**
 * English is the default at /. A visitor only sees another language if they
 * picked it from the language menu (remembered in the NEXT_LOCALE cookie).
 * We never switch based on the browser language or the visitor's country.
 *
 * /dashboard and everything under it need a signed-in user; signed-out visitors go to /login.
 */
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const locale = localeOf(pathname);
  const path = withoutLocale(pathname, locale);
  const admin = path === "/admin" || path.startsWith("/admin/");
  const chosen = request.cookies.get(LOCALE_COOKIE)?.value;
  if (chosen && chosen !== DEFAULT_LOCALE && (LOCALE_CODES as readonly string[]).includes(chosen) && !locale && !admin) {
    const url = request.nextUrl.clone();
    url.pathname = `/${chosen}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const isPrivate = path === "/dashboard" || path.startsWith("/dashboard/");
  const isLogin = path === "/login";
  const isHomeWithSession = path === "/" && request.cookies.getAll().some(
    ({ name }) => name.startsWith("sb-") || name === TEST_USER_COOKIE,
  );
  if (!isPrivate && !isLogin && !isHomeWithSession && !admin) return intl(request);

  // Refresh before the locale rewrite so server components receive the updated request cookies.
  const refreshed = NextResponse.next();
  const user = await routingSession(request, refreshed, isLogin || admin);
  if (admin && !user?.isAdmin) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const response = intl(request);
  for (const cookie of refreshed.cookies.getAll()) response.cookies.set(cookie);
  response.headers.set("Cache-Control", "private, no-store");
  if (isPrivate && !user) return redirectKeepingCookies(request, response, localized(locale, "/login"));
  if (isLogin && user) return redirectKeepingCookies(request, response, localized(locale, signedInPath(user.isAdmin)));
  return response;
}

export const config = {
  // Everything except Next internals, API and auth routes, metadata images and files with an extension.
  matcher: ["/((?!api|auth/|_next|_vercel|opengraph-image|icon|.*\\..*).*)"],
};
