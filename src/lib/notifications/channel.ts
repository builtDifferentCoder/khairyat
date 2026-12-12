export type NotificationChannelKind = "push" | "email";

export type Notification = {
  idempotencyKey: string;
  title: string;
  body: string;
  html?: string;
  url?: string;
};

export interface NotificationChannel<Recipient, Kind extends NotificationChannelKind = NotificationChannelKind> {
  readonly kind: Kind;
  send(recipient: Recipient, notification: Notification): Promise<{ id: string }>;
}
