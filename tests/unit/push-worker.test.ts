// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

const worker = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");

it("shows the ask without buttons if actions are rejected and sends only a receipt", async () => {
  const showNotification = vi.fn().mockRejectedValueOnce(new Error("Unsupported")).mockResolvedValue(undefined);
  const fetch = vi.fn().mockResolvedValue({});
  const handlers = new Map();
  runInNewContext(worker, { self: { registration: { showNotification }, addEventListener: handlers.set.bind(handlers) }, fetch });
  const waitUntil = vi.fn();
  handlers.get("push")({ waitUntil, data: { json: () => ({
    title: "Khairyat", body: "Still alive?", token: "private", receipt: "opaque", actionTitle: "Yep",
  }) } });
  await waitUntil.mock.calls[0][0];
  expect(showNotification).toHaveBeenCalledTimes(2);
  expect(showNotification.mock.calls[1][1]).not.toHaveProperty("actions");
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ receipt: "opaque", result: "fallback" });
});

it("focuses an open window and routes without replacing the page", async () => {
  const handlers = new Map();
  const origin = "https://example.test";
  const client = {
    url: origin + "/today", focus: vi.fn().mockResolvedValue(null), navigate: vi.fn(),
    postMessage: vi.fn((_message, [port]) => port.postMessage("routed")),
  };
  const fetch = vi.fn().mockResolvedValue({ok:true});
  const clients = { matchAll: async () => [client], openWindow: vi.fn() };
  runInNewContext(worker, {
    self: { location: { origin }, addEventListener: handlers.set.bind(handlers) },
    clients, fetch, AbortSignal, MessageChannel, setTimeout, clearTimeout, URL,
  });
  const waitUntil = vi.fn();
  const notification = { data: { notificationId:"id", url: "/looking-out-for" }, close: vi.fn() };
  handlers.get("notificationclick")({ waitUntil, notification });
  await waitUntil.mock.calls[0][0];
  expect(fetch).toHaveBeenCalledWith("/api/inbox/read", expect.objectContaining({body: JSON.stringify({id:"id"})}));
  expect(notification.close).toHaveBeenCalled();
  expect(client.focus).toHaveBeenCalled();
  expect(client.postMessage.mock.calls[0][0]).toEqual({ type: "navigate", url: origin + "/looking-out-for" });
  expect(client.navigate).not.toHaveBeenCalled();
  expect(clients.openWindow).not.toHaveBeenCalled();
});
