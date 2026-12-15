import { X } from "lucide-react";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { reminderCookie, reminderLifetime, showReminder } from "@/lib/checkin/people-reminder";
import { requireApp } from "@/lib/checkin/session";
import type { Person } from "@/lib/checkin/types";

async function dismiss() {
  "use server";
  const app = await requireApp();
  (await cookies()).set(reminderCookie(app.session.user.id), "1", {
    maxAge: reminderLifetime, path: "/", sameSite: "lax", httpOnly: true, secure: Boolean(process.env.VERCEL),
  });
}

export async function PeopleReminder({ userId, people }: { userId: string; people: Person[] }) {
  if (!showReminder(people, (await cookies()).has(reminderCookie(userId)))) return null;
  const t = await getTranslations("checkin.today");
  const full = people.filter(person => person.status === "invited").length >= 5;
  return (
    <aside className="flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2">
      <Link className="app-button flex min-h-control flex-1 items-center rounded-control text-sm" href={full ? "/people" : "/people/add"}>
        <span>{t("noPeople")}{" "}<strong className="text-action-text">{t("addSomeone")}</strong></span>
      </Link>
      <form action={dismiss}>
        <button className="grid size-control place-items-center rounded-full text-text-muted" type="submit" aria-label={t("dismissPeople")}>
          <X aria-hidden className="size-5" />
        </button>
      </form>
    </aside>
  );
}
