import { getTranslations } from "next-intl/server";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { DashboardProfileMenu } from "@/components/sections/DashboardProfileMenu";
import { SignOutForm } from "@/components/sections/SignOutForm";
import { getPageSession } from "@/lib/auth/session";

export async function DashboardProfile() {
  const [session, t] = await Promise.all([getPageSession(), getTranslations("app")]);
  if (!session) return null;
  const { user } = session;

  return (
    <DashboardProfileMenu label={t("profile")} avatar={<AccountAvatar name={user.name ?? user.email} />}>
      <div className="flex flex-col gap-1 px-3 py-2 text-sm text-text-muted">
        {user.name && <span dir="auto" className="wrap-break-word font-semibold text-text">{user.name}</span>}
        <bdi className="wrap-break-word">{user.email}</bdi>
      </div>
      <div className="mt-1 border-t border-border pt-1">
        <SignOutForm />
      </div>
    </DashboardProfileMenu>
  );
}
