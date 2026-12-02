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

export async function AccountNav({ signInLabel }: { signInLabel: string }) {
  const user = (await getPageSession())?.user;
  if (!user) return <SignInLink label={signInLabel} />;

  const t = await getTranslations("nav");
  return (
    <Link
      href="/dashboard"
      aria-label={t("account")}
      className="inline-flex size-control shrink-0 items-center justify-center rounded-full hover:bg-bg-subtle"
    >
      <AccountAvatar key={user.avatarUrl} name={user.name ?? user.email} photo={user.avatarUrl} />
    </Link>
  );
}
