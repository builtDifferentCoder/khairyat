import { createServerClient } from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { supabasePublicEnv } from "./lib/supabase/config";

const intl = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const env = supabasePublicEnv();
  if (!env || !request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))) return intl(request);

  let applyResponseCookies: ((response: ReturnType<typeof intl>) => void) | undefined;
  const client = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        applyResponseCookies = (response) => {
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        };
      },
    },
  });
  await client.auth.getUser();
  const response = intl(request);
  applyResponseCookies?.(response);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!api|auth/|_next|_vercel|opengraph-image|icon|.*\\..*).*)"],
};
