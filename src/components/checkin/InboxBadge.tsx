import { inboxSummary } from "@/lib/checkin/feed";
import { LiveInvites } from "./LiveInvites";

export async function InboxBadge({ live = false }: { live?: boolean }) {
  const data = await inboxSummary().catch(() => { console.error("Inbox count unavailable"); return null; });
  return data && <LiveInvites live={live} count={data.count} topic={data.topic} />;
}
