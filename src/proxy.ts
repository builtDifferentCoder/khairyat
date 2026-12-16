import { browserPolicy } from "./lib/security";
import createMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";
import { TEST_USER_COOKIE, testAuthEnabled, testUserFromCookie } from "./lib/auth/test-mode";
import { DEFAULT_LOCALE } from "./i18n/locales";
import { routing } from "./i18n/routing";
import { supabasePublicEnv } from "./lib/supabase/config";

const intl = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = browserPolicy(nonce, process.env.NODE_ENV === "development");
  // next-intl forwards these request headers on its internal rewrite.
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", policy);
  const response = await route(request);
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

async function route(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/^\/en(?=\/|$)/, "");
  if (["GET","HEAD"].includes(request.method) && (path !== request.nextUrl.pathname ||
      request.nextUrl.hostname === "www.khairyat.com" ||
      (request.nextUrl.hostname === "khairyat.com" && request.nextUrl.protocol === "http:"))) {
    const canonical = request.nextUrl.clone();
    if (["www.khairyat.com","khairyat.com"].includes(canonical.hostname)) {
      canonical.protocol = "https:";
      canonical.hostname = "khairyat.com";
    }
    canonical.pathname = path || "/";
    return NextResponse.redirect(canonical, 301);
  }
  const guest = ["/", "", "/welcome", "/login", "/signup", "/recover"].includes(path);
  const today = () => NextResponse.redirect(new URL("/today", request.url), {
    headers: { "Cache-Control": "private, no-store" },
  });
  if (guest && testAuthEnabled(process.env, request.headers.get("host"))) {
    return testUserFromCookie(request.cookies.get(TEST_USER_COOKIE)?.value) ? today() : intl(request);
  }
  const admin = path === "/admin" || path.startsWith("/admin/");
  const blocked = () => NextResponse.rewrite(new URL(`/${DEFAULT_LOCALE}/retired-route`, request.url), {
    status: 404, request: {headers: request.headers}, headers: { "Cache-Control": "private, no-store" },
  });
  if (admin) {
    const { adminConfig, adminCookie, validAdminSession } = await import("./lib/auth/admin-session");
    const config = adminConfig(request.headers.get("host"));
    if (path !== "/admin" && !validAdminSession(config, request.cookies.get(adminCookie)?.value)) return blocked();
    const response = intl(request);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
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
          for (const { name, value, options } of list) response.cookies.set(name, value, { ...options, httpOnly: true, secure: process.env.NODE_ENV === "production" || request.nextUrl.protocol === "https:", sameSite: "lax" });
        };
      },
    },
  });
  const { data } = await client.auth.getClaims();
  const response = guest && data?.claims.sub ? today() : intl(request);
  applyResponseCookies?.(response);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!(?:api|auth|_next|_vercel|brand|manifest|opengraph-image|twitter-image|icon)(?:/|$)|.*\\.[^/]+$).*)"],
};
