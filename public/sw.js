/* global self, clients */
self.addEventListener("push", (event) => {
  const data = event.data?.json();
  if (!data || typeof data.title !== "string" || typeof data.body !== "string") return;
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    tag: data.tag,
    icon: "/api/pwa-icon/192",
    data: { token: data.token },
    actions: data.token && data.actionTitle ? [{ action: "check-in", title: data.actionTitle }] : [],
  }));
});

self.addEventListener("notificationclick", (event) => {
  const token = event.notification.data?.token;
  event.notification.close();
  event.waitUntil((async () => {
    if (event.action === "check-in" && typeof token === "string") {
      const response = await fetch("/api/check-in", {
        method: "POST", credentials: "omit", headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
      if (response?.ok) return;
    }
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const today = new URL("/today", self.location.origin);
    const existing = windows.find((client) => new URL(client.url).origin === today.origin);
    if (existing) {
      const destination = await existing.navigate(today.href);
      if (destination) { await destination.focus(); return; }
    }
    await clients.openWindow(today.href);
  })());
});
