const MAX_AGE = 5 * 60_000;

export function healthyHeartbeat(tickAt: string | null, now: Date) {
  const age = tickAt ? now.getTime() - Date.parse(tickAt) : NaN;
  return age >= 0 && age < MAX_AGE;
}

export async function healthResponse(latest: () => Promise<string | null>, now: Date) {
  let ok = false;
  try { ok = healthyHeartbeat(await latest(), now); } catch { /* A failed database read is unhealthy. */ }
  return Response.json({ status: ok ? "ok" : "unavailable" }, {
    status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" },
  });
}
