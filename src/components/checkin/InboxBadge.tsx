import { inbox } from "@/lib/checkin/inbox";
import { LiveInvites } from "./LiveInvites";

export async function InboxBadge({ live = false }: { live?: boolean }) {
  const data = await inbox();
  return data && <LiveInvites live={live} count={data.requests.length} topic={data.topic} />;
}
