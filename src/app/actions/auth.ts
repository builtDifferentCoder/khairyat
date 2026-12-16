"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getSession } from "@/lib/auth/session";

export async function signOut(): Promise<"error"> {
  try {
    const session = await getSession();
    await session?.signOut();
  } catch {
    return "error";
  }
  return redirect({ href: "/", locale: await getLocale() });
}
