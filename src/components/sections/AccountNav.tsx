import { getTranslations } from "next-intl/server";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { Link } from "@/i18n/navigation";
import { getPageSession } from "@/lib/auth/session";

export function SignInLink({ label }: { label: string }) {
  return (
    <Link href="/login" className="inline-flex min-h-control items-center px-2 text-md font-semibold hover:underline">
      {label}
    </Link>
  );
}

export async function AccountNav({ signInLabel }: { signInLabel?: string }) {
  const user = (await getPageSession())?.user;
  if (!user) return signInLabel ? <SignInLink label={signInLabel} /> : null;

  const t = await getTranslations("nav");
  const name = user.name ?? user.email;
  return (
    <Link
      href={signInLabel ? "/dashboard" : "/dashboard/settings"}
      aria-label={t("account")}
      className="inline-flex size-control shrink-0 items-center justify-center hover:bg-bg-warm"
    >
      <AccountAvatar key={user.avatarUrl} name={name} photo={user.avatarUrl} />
    </Link>
  );
}
