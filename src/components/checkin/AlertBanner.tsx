import { getWatchList, getAppContext } from "@/lib/checkin/store";
import { subscriptionPublicKey } from "@/lib/notifications/vapid";
import { AlertSetup } from "./AlertSetup";
import { alertChannels } from "@/lib/checkin/alert-channels";

export async function AlertBanner() {
  const [app, entries, channels] = await Promise.all([getAppContext(), getWatchList(), alertChannels()]);
  if (!app) return null;
  const off = entries.filter(entry => !entry.request && channels.get(entry.person_id) === "off");
  return off.map(entry => <AlertSetup banner key={entry.person_id} person={entry.person_id} name={entry.name}
    publicKey={subscriptionPublicKey(app.test)} />);
}
