/* global self, clients */
self.addEventListener("push", (event) => {
  const data = event.data?.json();
  if (!data || typeof data.title !== "string" || typeof data.body !== "string") return;
  event.waitUntil((async () => {
    const options = {
      body: data.body, tag: data.tag, icon: "/brand/khairyat-icon-192.png",
      badge: "/brand/khairyat-badge-96.png", data: { token: data.token, url: data.url },
    };
    let result = "shown";
    try {
      await self.registration.showNotification(data.title, {
        ...options, actions: data.token && data.actionTitle ? [{ action: "check-in", title: data.actionTitle }] : [],
      });
    } catch {
      // Some browsers reject notification actions. Still display the question.
      result = "fallback";
      try { await self.registration.showNotification(data.title, options); }
      catch { result = "failed"; }
    }
    if (data.receipt) await fetch("/api/push/receipt", {
      method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receipt: data.receipt, result }),
    }).catch(() => {});
  })());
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
    const link = event.notification.data?.url;
    const target = new URL(typeof link === "string" && /^\/(?!\/)/.test(link) ? link : "/today", self.location.origin);
    const destinationUrl = target.origin === self.location.origin ? target.href : new URL("/today", self.location.origin).href;
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) {
      const destination = await existing.navigate(destinationUrl);
      if (destination) { await destination.focus(); return; }
    }
    await clients.openWindow(destinationUrl);
  })());
});
