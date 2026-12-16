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
