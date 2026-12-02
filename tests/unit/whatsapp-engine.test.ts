import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import WhatsAppSimulator from "@/app/[locale]/dev/whatsapp/page";
import { MetaCloudClient, resendEmail } from "@/lib/whatsapp/client";
import { metaConfig, simulatorAllowed } from "@/lib/whatsapp/config";
import { handleReply, tick } from "@/lib/whatsapp/engine";
import { DAY, MINUTE } from "@/lib/whatsapp/escalation";
import { signAck, verifyAck, verifySignature } from "@/lib/whatsapp/security";
import { createSimulation, simulationPhones, simulationStart } from "@/lib/whatsapp/simulator";
import { templateBodies, templateLanguages, templateNames, type TemplateKind } from "@/lib/whatsapp/templates";
import { processWebhook } from "@/lib/whatsapp/webhook";

const time = (minutes: number) => new Date(Date.parse(simulationStart) + minutes * MINUTE);
const payload = (value: object) => ({ entry: [{ changes: [{ field: "messages", value }] }] });
const signature = (body: Buffer) => `sha256=${createHmac("sha256", "secret").update(body).digest("hex")}`;
const alertId = "fc3b5720-d491-4d19-8a5a-7f4ce4aa6cd9";

afterEach(() => vi.unstubAllEnvs());

describe("trust boundaries", () => {
  it("returns 404 for the simulator in production and gates the mock away from Vercel previews", async () => {
    expect(simulatorAllowed({ NODE_ENV: "production", WHATSAPP_MODE: "mock" })).toBe(false);
    expect(simulatorAllowed({ NODE_ENV: "development", VERCEL: "1", WHATSAPP_MODE: "mock" })).toBe(false);
    expect(simulatorAllowed({ NODE_ENV: "development", WHATSAPP_MODE: "meta" })).toBe(false);
    expect(simulatorAllowed({ NODE_ENV: "development", WHATSAPP_MODE: "mock" })).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("WHATSAPP_MODE", "mock");
    expect(createSimulation()).toBeNull();
    await expect(WhatsAppSimulator({ params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({}) })).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });

  it("enables the Meta client only with the full configuration", () => {
    const configured = { WHATSAPP_MODE: "meta", WHATSAPP_TOKEN: "token", WHATSAPP_PHONE_NUMBER_ID: "123", WHATSAPP_GRAPH_VERSION: "v27.0", WHATSAPP_APP_SECRET: "app", WHATSAPP_VERIFY_TOKEN: "verify", ACK_SIGNING_SECRET: "ack" };
    expect(metaConfig(configured)).toEqual({ token: "token", phoneId: "123", version: "v27.0" });
    for (const name of Object.keys(configured)) expect(metaConfig({ ...configured, [name]: "" })).toBeNull();
    expect(metaConfig({ ...configured, WHATSAPP_MODE: "mock" })).toBeNull();
  });

  it("authenticates the exact webhook body and rejects missing and modified credentials", () => {
    const body = Buffer.from('{"message":"خیریت"}');
    expect(verifySignature(body, signature(body), "secret")).toBe(true);
    expect(verifySignature(Buffer.concat([body, Buffer.from(" ")]), signature(body), "secret")).toBe(false);
    expect(verifySignature(body, signature(body), "wrong")).toBe(false);
    expect(verifySignature(body, signature(body), undefined)).toBe(false);
    expect(verifySignature(body, null, "secret")).toBe(false);
    expect(verifySignature(body, "sha256=aaa", "secret")).toBe(false);
  });

  it("verifies the alert, expiry and signature together", () => {
    const expires = Math.floor(time(10).getTime() / 1000);
    const token = signAck(alertId, expires, "secret");
    expect(verifyAck(token, time(9), "secret")).toBe(alertId);
    expect(verifyAck(token, time(10), "secret")).toBeNull();
    expect(verifyAck(token, time(9), "wrong")).toBeNull();
    expect(verifyAck(token.replace(alertId, "a" + alertId.slice(1)), time(9), "secret")).toBeNull();
    expect(verifyAck(`${token}~extra`, time(9), "secret")).toBeNull();
    expect(verifyAck(token.replace(String(expires), String(expires + 1)), time(9), "secret")).toBeNull();
  });
});

describe("engine", () => {
  function fixture() {
    vi.stubEnv("WHATSAPP_MODE", "mock");
    vi.stubEnv("VERCEL", "");
    return createSimulation()!;
  }

  it("runs overlapping ticks without duplicate messages or check-ins even after a time edit", async () => {
    const { engine, store, outbox } = fixture();
    await Promise.all(Array.from({ length: 5 }, () => tick(engine, time(0))));
    store.parents[0].checkin_time = "09:15";
    await tick(engine, time(15));
    expect(store.rows).toHaveLength(1);
    expect(outbox.map((m) => m.kind)).toEqual(["checkin"]);
    expect(store.heartbeats).toHaveLength(6);
  });

  it("logs disabled heartbeats and leaves real delivery work untouched", async () => {
    const { engine, store } = fixture();
    await expect(tick({ ...engine, whatsapp: null }, time(240))).resolves.toBe("disabled");
    expect(store.rows).toHaveLength(0);
    expect(store.heartbeats.at(-1)?.state).toBe("disabled");
  });

  it("records one reply and one thank-you for duplicate webhooks and alerts all contacts immediately", async () => {
    const { engine, store, outbox } = fixture();
    await tick(engine, time(0));
    const checkinId = store.rows[0].id;
    const button = { type: "button", id: "wamid.1", from: simulationPhones.parent.slice(1), timestamp: String(+time(3) / 1000), button: { payload: `help:${checkinId}` } };
    const data = payload({ messages: [button] });
    await Promise.all([processWebhook(engine, data, time(3)), processWebhook(engine, data, time(3))]);
    expect(store.rows[0].status).toBe("needs_help");
    expect(outbox.filter((m) => m.kind === "help").map((m) => m.to)).toEqual([simulationPhones.primary, simulationPhones.backup]);
    expect(outbox.filter((m) => m.kind === "thanks")).toHaveLength(1);
    expect(store.events.has("in:wamid.1")).toBe(true);
  });

  it("ignores a mismatched sender or phone ID and records delivery statuses without inventing billed costs", async () => {
    const { engine, store } = fixture();
    await tick(engine, time(0));
    const id = store.rows[0].id;
    await handleReply(engine, { id: "wrong-sender", phone: simulationPhones.primary, checkinId: id, at: time(1).toISOString(), answer: "help", payload: {} }, time(1));
    const data = payload({ metadata: { phone_number_id: "100" }, statuses: [
      { id: "wamid.1", status: "delivered", timestamp: "123", pricing: { billable: true } },
      { id: "wamid.1", status: "read", timestamp: "124", pricing: { billable: false } },
    ] });
    await processWebhook(engine, data, time(1), "200");
    expect(store.events.has("status:wamid.1:delivered:123")).toBe(false);
    await processWebhook(engine, data, time(1), "100");
    await processWebhook(engine, data, time(1), "100");
    expect(store.rows[0].status).toBe("sent");
    expect(store.events.get("status:wamid.1:delivered:123")?.cost_usd).toBeNull();
    expect(store.events.get("status:wamid.1:read:124")?.cost_usd).toBe(0);
  });

  it("uses a token once across competing acknowledgements and cancels the backup", async () => {
    const { engine, store, outbox } = fixture();
    await tick(engine, time(0));
    await tick(engine, time(240));
    const token = outbox.find((m) => m.kind === "missed")!.ackToken!;
    const id = verifyAck(token, time(241), engine.ackSecret)!;
    const results = await Promise.all([store.ack(id, time(241).toISOString()), store.ack(id, time(241).toISOString())]);
    expect(results).toEqual([true, false]);
    await tick(engine, time(300));
    expect(outbox.some((m) => m.kind === "backup")).toBe(false);
  });

  it("retries exactly three times at 1/2/4 minute intervals before emailing each contact", async () => {
    const { engine, store, outbox } = fixture();
    await tick(engine, time(0));
    const send = vi.spyOn(engine.whatsapp!, "sendTemplate").mockRejectedValue(new Error("provider rejected"));
    const email = vi.spyOn(engine, "sendEmail");
    for (const minutes of [240, 240, 241, 242, 243, 246]) await tick(engine, time(minutes));
    expect(send).toHaveBeenCalledTimes(6);
    expect(email).not.toHaveBeenCalled();
    await Promise.all([tick(engine, time(247)), tick(engine, time(247))]);
    expect(send).toHaveBeenCalledTimes(8);
    expect(email).toHaveBeenCalledTimes(2);
    expect(outbox.filter((message) => message.kind === "email").map((message) => message.to)).toEqual(["sara@example.test", "bilal@example.test"]);
    expect([...store.events.keys()].filter((key) => key.startsWith("failure:"))).toHaveLength(8);
  });

  it("retries a failed delivery webhook with the same budget and deduplicates the event", async () => {
    const { engine, store, outbox } = fixture();
    await tick(engine, time(0));
    await tick(engine, time(240));
    const alert = outbox.find((entry) => entry.kind === "missed")!;
    const failed = payload({ statuses: [{ id: alert.id, status: "failed", timestamp: String(+time(241) / 1000) }] });
    await Promise.all([processWebhook(engine, failed, time(241)), processWebhook(engine, failed, time(241))]);
    await tick(engine, time(241));
    expect(outbox).toHaveLength(3);
    await tick(engine, time(242));
    expect(outbox).toHaveLength(4);
    expect(outbox.at(-1)?.to).toBe(alert.to);
    expect(store.jobs.find((job) => job.id === verifyAck(alert.ackToken!, time(242), engine.ackSecret))?.failures).toBe(1);
  });
});

describe("transports", () => {
  it("keeps all WhatsApp Manager submission bodies and controls in sync with the simulator", () => {
    const docs = readFileSync("docs/whatsapp-templates.md", "utf8");
    for (const kind of Object.keys(templateNames) as TemplateKind[]) {
      for (const locale of ["en", "ur"] as const) {
        const lang = templateLanguages[locale];
        const variant = docs.split(`## \`${templateNames[kind]}\` · ${locale}\n`)[1]?.split("\n## ")[0];
        expect(variant).toContain(templateBodies[kind][locale]);
        expect(variant).toContain(`needsReview · ${lang.needsReview}`);
        for (const label of kind === "checkin" || kind === "reminder" ? lang.buttons : [lang.ack]) expect(variant).toContain(label);
      }
    }
  });

  it("builds Meta template button parameters and refuses text outside the reply window", async () => {
    const request = vi.fn<typeof fetch>(async () => Response.json({ messages: [{ id: "wamid.1" }] }));
    const api = new MetaCloudClient({ token: "token", phoneId: "123", version: "v27.0" }, request);
    await api.sendTemplate({ to: simulationPhones.parent, kind: "checkin", checkinId: alertId, language: "ur", parentName: "Ammi" });
    await api.sendTemplate({ to: simulationPhones.primary, kind: "missed", ackToken: "token", language: "en", parentName: "Ammi" });
    expect(request.mock.calls[0][0]).toBe("https://graph.facebook.com/v27.0/123/messages");
    const bodies = request.mock.calls.map((call) => JSON.parse(String(call[1]?.body)));
    expect(bodies[0].template.language.code).toBe("ur");
    expect(bodies[0].template.components[1].parameters).toEqual([{ type: "payload", payload: `fine:${alertId}` }]);
    expect(bodies[1].template.components[1].parameters).toEqual([{ type: "text", text: "token" }]);
    const text = { to: simulationPhones.parent, body: "Thanks", inboundAt: time(0) };
    await expect(api.sendText({ ...text, now: new Date(+time(0) + DAY) })).rejects.toThrow("window closed");
    await api.sendText({ ...text, now: new Date(+time(0) + DAY - 1) });
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("treats a missing Resend key as a no-op and uses a stable send key when configured", async () => {
    const request = vi.fn<typeof fetch>(async () => Response.json({ id: "email.1" }));
    const email = { id: alertId, to: "a@example.test", body: "Khairyat check-in", subject: "Check-in", ackUrl: "https://khairyat.com/ack/token", ackLabel: "Checked, all good" };
    await expect(resendEmail(undefined, request)(email)).resolves.toBeNull();
    expect(request).not.toHaveBeenCalled();
    await resendEmail("key", request)(email);
    expect(new Headers(request.mock.calls[0][1]?.headers).get("idempotency-key")).toBe(alertId);
  });
});
