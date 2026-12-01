import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALE_CODES } from "./i18n/locales";
import { LOCALE_COOKIE, routing } from "./i18n/routing";

const intl = createMiddleware(routing);

function hasLocalePrefix(pathname: string): boolean {
  return LOCALE_CODES.some((code) => pathname === `/${code}` || pathname.startsWith(`/${code}/`));
}

/**
 * English is the default at /. A visitor only sees another language if they
 * picked it from the language menu (remembered in the NEXT_LOCALE cookie).
 * We never switch based on the browser language or the visitor's country.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const chosen = request.cookies.get(LOCALE_COOKIE)?.value;
  if (
    chosen &&
    chosen !== DEFAULT_LOCALE &&
    (LOCALE_CODES as readonly string[]).includes(chosen) &&
    !hasLocalePrefix(pathname)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = `/${chosen}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }
  return intl(request);
}

export const config = {
  // Everything except Next internals, API routes, metadata images and files with an extension.
  matcher: ["/((?!api|_next|_vercel|opengraph-image|icon|.*\\..*).*)"],
};
