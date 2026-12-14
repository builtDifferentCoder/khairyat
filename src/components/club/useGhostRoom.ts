"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { recordGhostFilter } from "@/app/actions/ghost";
import { createGhostKeyPair, decryptGhostMessage, deriveGhostKey, encryptGhostMessage, filterGhostMessage, type GhostCiphertext } from "@/lib/club/ghost-message";
import { ghostReportTime, ghostRoomState, ghostWireEvent, type GhostRelayInput, type GhostRoomState, type GhostWireEvent } from "@/lib/club/ghost-model";
import { supabasePublicEnv } from "@/lib/supabase/config";

export type GhostLine = { id: string; text: string; own: boolean };
type Keys = { pair: ReturnType<typeof createGhostKeyPair>; shared?: CryptoKey; remote?: string; seen: Set<string> };

export function useGhostRoom(initial: GhostRoomState, serverNow: number, test: boolean, preview: boolean, initialLines: GhostLine[], terms: string[]) {
  const [state, setState] = useState<GhostRoomState | null>(initial);
  const [now, setNow] = useState(serverNow);
  const [connectedRoom, setConnectedRoom] = useState(preview ? initial.room : null);
  const [presenceRoom, setPresenceRoom] = useState<string | null>(null);
  const [closedAt, setClosedAt] = useState<string | null>(null);
  const [messages, setMessages] = useState(initialLines);
  const [networkError, setNetworkError] = useState(false);
  const [attempt, retry] = useState(0);
  const offset = useRef(0);
  const cursor = useRef(0);
  const keys = useRef<Keys | null>(null);
  const peer = initial.peer.publicId;
  const self = initial.self.publicId;
  const base = `/api/club/ghost/${peer}`;
  const room = state?.room;
  const phase = state?.phase;
  const endsAt = state?.endsAt;
  const realtimeRoom = phase === "live" || phase === "decide" ? room : null;

  const relay = useCallback(async (payload: GhostRelayInput) => {
    try {
      const response = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (response.ok) return "sent";
      return response.status === 429 ? "limit" : response.status === 404 ? "closed" : "retry";
    } catch {
      return "retry";
    }
  }, [base]);

  const receive = useCallback(async (event: GhostWireEvent, currentRoom: string) => {
    const active = keys.current;
    if (!active || event.sender !== peer) return;
    if (event.event === "key") {
      const pair = await active.pair;
      if (active.remote === event.body.key || keys.current !== active) return;
      const shared = await deriveGhostKey(pair.privateKey, event.body.key);
      if (keys.current !== active || active.remote === event.body.key) return;
      active.shared = shared;
      active.remote = event.body.key;
      setConnectedRoom(currentRoom);
      void relay({ event: "key", room: currentRoom, body: { key: pair.publicKey } });
      return;
    }
    if (!active.shared || active.seen.has(event.body.iv)) return;
    const text = await decryptGhostMessage(active.shared, currentRoom, peer, event.body);
    if (keys.current !== active || active.seen.has(event.body.iv)) return;
    active.seen.add(event.body.iv);
    setMessages((lines) => [...lines, { id: event.body.iv, text, own: false }]);
  }, [peer, relay]);

  useEffect(() => {
    if (preview) return;
    if (!realtimeRoom) return;
    const room = realtimeRoom;
    const active: Keys = { pair: createGhostKeyPair(), seen: new Set() };
    keys.current = active;
    let unsubscribe: (() => void) | undefined;
    let stopped = false;
    const offer = async () => {
      const pair = await active.pair;
      if (!stopped && !active.shared) await relay({ event: "key", room, body: { key: pair.publicKey } });
    };
    const onBroadcast = (event: GhostWireEvent["event"], payload: unknown) => {
      if (stopped) return;
      const parsed = ghostWireEvent.safeParse({ event, ...payload as object });
      if (parsed.success) void receive(parsed.data, room).catch(() => {});
    };
    async function connect() {
      if (test) {
        await offer();
        return;
      }
      const config = supabasePublicEnv();
      if (!config) throw new Error("Realtime configuration unavailable");
      const [{ createClient }, token] = await Promise.all([
        import("@supabase/supabase-js"),
        fetch(`${base}?token=${room}`, { cache: "no-store" }).then((response) => response.ok ? response.json() : null),
      ]);
      if (stopped) return;
      if (typeof token?.token !== "string") throw new Error("Realtime session unavailable");
      const client = createClient(config.url, config.anonKey, { accessToken: async () => token.token });
      const channel = client.channel(`ghost:${room}`, { config: { private: true, presence: { key: self } } });
      channel.on("broadcast", { event: "key" }, ({ payload }) => onBroadcast("key", payload));
      channel.on("broadcast", { event: "message" }, ({ payload }) => onBroadcast("message", payload));
      channel.on("broadcast", { event: "outcome" }, () => { if (!stopped) retry((value) => value + 1); });
      channel.on("presence", { event: "sync" }, () => {
        if (stopped) return;
        const together = peer in channel.presenceState();
        setPresenceRoom(together ? room : null);
        if (together) void offer().catch(() => {});
      });
      unsubscribe = () => { void client.removeChannel(channel); };
      channel.subscribe((status) => {
        if (stopped) return;
        if (status === "SUBSCRIBED") {
          setNetworkError(false);
          void channel.track({ online: true });
          void offer().catch(() => setNetworkError(true));
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setNetworkError(true);
          setPresenceRoom(null);
        }
      });
    }
    void connect().catch(() => { if (!stopped) setNetworkError(true); });
    const handshake = window.setInterval(() => void offer().catch(() => {}), 1_600);
    return () => {
      stopped = true;
      window.clearInterval(handshake);
      if (keys.current === active) keys.current = null;
      unsubscribe?.();
    };
  }, [attempt, base, peer, preview, receive, relay, realtimeRoom, self, test]);

  useEffect(() => {
    if (preview) return;
    offset.current = serverNow - Date.now();
    let stopped = false;
    const cancelled = new AbortController();
    async function sync() {
      const sent = Date.now();
      const response = await fetch("/api/time", { cache: "no-store", signal: cancelled.signal });
      const time = response.ok ? (await response.json()).now : null;
      if (typeof time === "number" && !stopped) {
        offset.current = time - (sent + Date.now()) / 2;
        setNow(Date.now() + offset.current);
      }
    }
    async function poll() {
      try {
        const response = await fetch(`${base}${test ? `?after=${cursor.current}` : ""}`, { cache: "no-store", signal: cancelled.signal });
        if (stopped) return;
        if (response.status === 404) {
          setClosedAt((previous) => previous ?? new Date(Date.now() + offset.current).toISOString());
          setState(null);
          return;
        }
        if (!response.ok) throw new Error("Room refresh failed");
        const data = await response.json();
        const refreshed = ghostRoomState.parse(data.state);
        if (stopped) return;
        setState(refreshed);
        if (test && refreshed.room && Array.isArray(data.events)) {
          cursor.current = data.offset;
          for (const event of data.events) {
            const parsed = ghostWireEvent.safeParse(event);
            if (parsed.success) await receive(parsed.data, refreshed.room).catch(() => {});
          }
        }
        if (test) await sync();
      } catch {
        if (!stopped) setNetworkError(true);
      }
    }
    void sync().catch(() => {});
    void poll();
    const update = window.setInterval(() => setNow(Date.now() + offset.current), 250);
    const poller = window.setInterval(() => void poll(), test ? 400 : 1_500);
    const resync = window.setInterval(() => void sync().catch(() => {}), 30_000);
    return () => {
      stopped = true;
      cancelled.abort();
      window.clearInterval(update);
      window.clearInterval(poller);
      window.clearInterval(resync);
    };
  }, [attempt, base, preview, receive, serverNow, test]);

  const finishedAt = state?.finishedAt ?? closedAt;
  useEffect(() => {
    if (!finishedAt || preview) return;
    const forget = window.setTimeout(() => setMessages([]), Math.max(0, Date.parse(finishedAt) + ghostReportTime - Date.now() - offset.current));
    return () => window.clearTimeout(forget);
  }, [finishedAt, preview]);

  async function send(text: string) {
    const active = keys.current;
    if (!room || !active?.shared || !endsAt || now >= Date.parse(endsAt) || phase !== "live") return "closed";
    let body: GhostCiphertext;
    try { body = await encryptGhostMessage(active.shared, room, self, text); } catch { return "retry"; }
    const status = await relay({ event: "message", room, body });
    if (status === "sent") {
      setMessages((lines) => [...lines, { id: body.iv, text, own: true }]);
      if (!test && filterGhostMessage(text, terms).warnings) void recordGhostFilter(room, self).catch(() => {});
    }
    return status;
  }

  const reportable = !finishedAt || now < Date.parse(finishedAt) + ghostReportTime;
  return { state, setState, now, messages, reportable, connected: preview || Boolean(room && connectedRoom === room && (test || presenceRoom === room)),
    networkError, retry: () => { setNetworkError(false); setConnectedRoom(null); retry((value) => value + 1); }, send };
}
