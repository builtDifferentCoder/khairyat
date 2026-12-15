import type { NotificationChannel } from "./channel";

export function resendChannel(key: string, request = fetch): NotificationChannel<string, "email"> {
  return {
    kind: "email",
    async send(recipient, notification) {
      const response = await request("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "Idempotency-Key": notification.idempotencyKey,
        },
        body: JSON.stringify({
          from: "Khairyat <noreply@khairyat.com>",
          reply_to: "hello@khairyat.com",
          to: [recipient],
          subject: notification.title,
          text: notification.body,
          html: notification.html,
        }),
        signal: AbortSignal.timeout(8_000),
      });
      const data = await response.json();
      if (!response.ok || typeof data.id !== "string") throw new Error(`Resend send failed (${response.status})`);
      return { id: data.id };
    },
  };
}
