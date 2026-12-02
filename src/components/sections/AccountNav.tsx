import { getTranslations } from "next-intl/server";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { ButtonLink } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { getPageSession } from "@/lib/auth/session";

export function SignInLink({ label }: { label: string }) {
  return (
    <ButtonLink
      href="/login"
      variant="secondary"
      className="h-auto! min-h-control min-w-0 px-2! py-1 text-center text-sm! md:whitespace-nowrap md:px-3!"
    >
      {label}
    </ButtonLink>
  );
}

export async function AccountNav({ signInLabel }: { signInLabel?: string }) {
  const user = (await getPageSession())?.user;
  if (!user) return signInLabel ? <SignInLink label={signInLabel} /> : null;

  const t = await getTranslations("nav");
  const initial = Array.from(user.name ?? user.email)[0].toUpperCase();
  return (
    <Link
      href={signInLabel ? "/dashboard" : "/dashboard/settings"}
      aria-label={t("account")}
      className="inline-flex size-control shrink-0 items-center justify-center rounded-full hover:bg-bg-subtle"
    >
      <AccountAvatar key={user.avatarUrl} initial={initial} photo={user.avatarUrl} />
    </Link>
  );
}
