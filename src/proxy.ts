import createMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "./lib/auth/test-mode";
import { DEFAULT_LOCALE } from "./i18n/locales";
import { routing } from "./i18n/routing";
import { supabasePublicEnv } from "./lib/supabase/config";

const intl = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/^\/en(?=\/|$)/, "");
  const guest = ["/", "", "/welcome", "/login", "/signup", "/recover"].includes(path);
  const today = () => NextResponse.redirect(new URL("/today", request.url), {
    headers: { "Cache-Control": "private, no-store" },
  });
  if (guest && testAuthEnabled(process.env, request.headers.get("host"))) {
    return testUserFromCookie(request.cookies.get(TEST_USER_COOKIE)?.value) ? today() : intl(request);
  }
  const admin = path === "/admin" || path.startsWith("/admin/");
  const blocked = () => NextResponse.rewrite(new URL(`/${DEFAULT_LOCALE}/retired-route`, request.url), {
    status: 404, headers: { "Cache-Control": "private, no-store" },
  });
  if (admin && testAuthEnabled(process.env, request.headers.get("host"))) {
    const user = testUserFromCookie(request.cookies.get(TEST_USER_COOKIE)?.value);
    const { testAdminRole } = await import("./lib/auth/admin");
    return user && !testAdminRole(user.email) ? blocked() : intl(request);
  }

  const env = supabasePublicEnv();
  if (!env || !request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))) return intl(request);

  let applyResponseCookies: ((response: ReturnType<typeof intl>) => void) | undefined;
  const { createServerClient } = await import("@supabase/ssr");
  const client = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        applyResponseCookies = (response) => {
          for (const { name, value, options } of list) response.cookies.set(name, value, { ...options, httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax" });
        };
      },
    },
  });
  let signedIn = false;
  let noAccess = false;
  if (admin) {
    const [{ resolveAdminRole }, { createSupabaseAdminClient }] = await Promise.all([
      import("./lib/auth/admin"), import("./lib/supabase/server"),
    ]);
    const { data: { user } } = await client.auth.getUser();
    noAccess = Boolean(user && (!user.email || !user.email_confirmed_at ||
      !(await resolveAdminRole(createSupabaseAdminClient(), user.email))));
  } else {
    const { data } = await client.auth.getClaims();
    signedIn = Boolean(data?.claims.sub);
  }
  const response = noAccess ? blocked() : guest && signedIn ? today() : intl(request);
  applyResponseCookies?.(response);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!(?:api|auth|_next|_vercel|brand|manifest|opengraph-image|twitter-image|icon)(?:/|$)|.*\\.[^/]+$).*)"],
};
