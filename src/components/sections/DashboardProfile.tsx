import { getTranslations } from "next-intl/server";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { SignOutForm } from "@/components/sections/SignOutForm";
import { getPageSession } from "@/lib/auth/session";

export async function DashboardProfile() {
  const [session, t] = await Promise.all([getPageSession(), getTranslations("app")]);
  if (!session) return null;
  const { user } = session;

  return (
    <details>
      <summary aria-label={t("profile")} className="grid size-control cursor-pointer list-none place-items-center rounded-full hover:bg-bg-subtle">
        <AccountAvatar name={user.name ?? user.email} />
      </summary>
      <div className="dashboard-profile-panel absolute inset-x-0 bottom-full z-20 mb-2 rounded-md border border-border bg-surface-raised p-2 shadow-popover">
        <div className="flex flex-col gap-1 px-3 py-2 text-sm text-text-muted">
          {user.name && <span dir="auto" className="wrap-break-word font-semibold text-text">{user.name}</span>}
          <bdi className="wrap-break-word">{user.email}</bdi>
        </div>
        <div className="mt-1 border-t border-border pt-1">
          <SignOutForm />
        </div>
      </div>
    </details>
  );
}
