/* global self, clients */
self.addEventListener("push", (event) => {
  const data = event.data?.json();
  if (!data || typeof data.title !== "string" || typeof data.body !== "string") return;
  event.waitUntil((async () => {
    const options = {
      body: data.body, tag: data.tag, icon: "/brand/khairyat-icon-192.png",
      badge: "/brand/khairyat-badge-96.png", data: { notificationId: data.notificationId, token: data.token, url: data.url },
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

self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(clients.claim()));

// Never fall back to a cached app shell or script from a different deployment.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method === "GET" && new URL(request.url).origin === self.location.origin &&
      (request.mode === "navigate" || request.destination === "script")) {
    event.respondWith(fetch(request, { cache: "no-store" }));
  }
});

async function navigate(client, url) {
  const channel = new MessageChannel();
  let timeout;
  try {
    await client.focus().catch(() => {});
    const routed = new Promise(resolve => {
      channel.port1.onmessage = event => resolve(event.data === "routed");
      timeout = setTimeout(() => resolve(false), 1500);
    });
    client.postMessage({ type: "navigate", url }, [channel.port2]);
    if (await routed) return;
  } catch {
    // An older page may not understand messages from the active worker.
  } finally {
    clearTimeout(timeout);
    channel.port1.close();
  }
  const destination = await client.navigate(url);
  await destination?.focus();
}

self.addEventListener("notificationclick", (event) => {
  event.waitUntil((async () => {
    const { token, url, notificationId } = event.notification.data ?? {};
    event.notification.close();
    if (notificationId) await fetch("/api/inbox/read", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: notificationId }), signal: AbortSignal.timeout(2000),
    }).catch(() => null);
    if (event.action === "check-in" && typeof token === "string") {
      const response = await fetch("/api/check-in", {
        method: "POST", credentials: "omit", headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
      if (response?.ok) return;
    }
    const origin = self.location.origin;
    const target = new URL(typeof url === "string" && URL.canParse(url, origin) ? url : "/today", origin);
    const href = target.origin === origin ? target.href : new URL("/today", origin).href;
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).origin === origin);
    if (existing) await navigate(existing, href);
    else await clients.openWindow(href);
  })());
});
