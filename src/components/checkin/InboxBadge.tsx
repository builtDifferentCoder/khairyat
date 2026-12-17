import { cookies } from "next/headers";
import { RememberInvite } from "./PersonalInvite";
import { inboxSummary } from "@/lib/checkin/feed";
import { LiveInvites } from "./LiveInvites";

export async function InboxBadge({ live = false }: { live?: boolean }) {
  const data = await inboxSummary().catch(() => { console.error("Inbox count unavailable"); return null; });
  const handoff = live && (await cookies()).has("khairyat-personal");
  return data && <>
    {handoff && <RememberInvite />}
    <LiveInvites live={live} count={data.count} topic={data.topic} />
  </>;
}
