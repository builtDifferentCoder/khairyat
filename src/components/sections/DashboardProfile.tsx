import { ChevronDown } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { SignOutForm } from "@/components/sections/SignOutForm";
import { getPageSession } from "@/lib/auth/session";

export async function DashboardProfile() {
  const [session, t] = await Promise.all([getPageSession(), getTranslations("app")]);
  if (!session) return null;
  const { user } = session;

  return (
    <div className="flex flex-col gap-2">
      <details className="group min-w-0">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-sm p-2 hover:bg-bg-subtle">
          <AccountAvatar key={user.avatarUrl} name={user.name ?? user.email} photo={user.avatarUrl} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold" dir="auto">{user.name ?? t("profile")}</span>
            <bdi className="block truncate text-sm text-text-muted">{user.email}</bdi>
          </span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-text-muted group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-1 px-2 py-2 text-sm text-text-muted">
          {user.name && <span dir="auto" className="wrap-break-word text-text">{user.name}</span>}
          <bdi className="wrap-break-word">{user.email}</bdi>
          {user.phone && <bdi className="wrap-break-word">{user.phone}</bdi>}
        </div>
      </details>
      <SignOutForm />
    </div>
  );
}
