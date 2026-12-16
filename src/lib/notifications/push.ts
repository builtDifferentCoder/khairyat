import { createHash } from "node:crypto";
import { sendNotification, type PushSubscription } from "web-push";
import type { Notification, NotificationChannel } from "./channel";
import messages from "../../../messages/en.json";

type PushRecipient = { subscription: PushSubscription; checkinToken?: string };
type PushSettings = { publicKey: string; privateKey: string; subject: string };

const vendorHosts = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.apple.com",
  "notify.windows.com",
];

export function trustedPushEndpoint(value: string) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.port && !url.username && !url.password && !url.hash &&
    vendorHosts.some((vendor) => url.hostname === vendor || url.hostname.endsWith(`.${vendor}`));
}

export function pushChannel(settings: PushSettings): NotificationChannel<PushRecipient, "push"> {
  return {
    kind: "push",
    async send(recipient, notification: Notification) {
      if (!trustedPushEndpoint(recipient.subscription.endpoint)) throw new Error("Invalid push subscription endpoint");
      await sendNotification(recipient.subscription, JSON.stringify({
        title: notification.title, body: notification.body, tag: notification.idempotencyKey,
        notificationId: notification.notificationId, receipt: notification.receipt, token: recipient.checkinToken, actionTitle: messages.checkin.push.action, url: notification.url,
      }), {
        vapidDetails: settings, TTL: notification.ttl ?? 3600, urgency: recipient.checkinToken || notification.receipt ? "high" : "normal", timeout: 8000,
        topic: createHash("sha256").update(notification.idempotencyKey).digest("base64url").slice(0, 32),
      });
      return { id: notification.idempotencyKey };
    },
  };
}
