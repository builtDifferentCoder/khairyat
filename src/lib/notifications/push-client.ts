export type PushStep = "permission" | "worker" | "subscribe" | "save" | "test";

export function pushAvailability({ ios, standalone, supported, denied }: {
  ios: boolean; standalone: boolean; supported: boolean; denied: boolean;
}) {
  if (ios && !standalone) return "ios";
  if (!supported) return "unsupported";
  return denied ? "denied" : "available";
}

export function pushProblem(step: PushStep, error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError") return "denied";
  if (name === "NotSupportedError") return "unsupported";
  if (step === "subscribe" && (name === "InvalidAccessError" || name === "InvalidCharacterError")) return "configuration";
  if (step === "worker" && name !== "TimeoutError") return "worker";
  return "network";
}

export function pushResponseProblem(status: number) {
  switch (status) {
    case 400: return "subscription";
    case 401: return "session";
    case 403: return "origin";
    case 410:
    case 404: return "device";
    case 409: return "linked";
    case 503: return "configuration";
    default: return "network";
  }
}

export function vapidBytes(key: string) {
  const encoded = key.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")), (char) => char.charCodeAt(0));
}

export async function checkDevice() {
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription || (subscription.expirationTime && subscription.expirationTime <= Date.now())) return false;
  const response = await fetch("/api/push/subscriptions", {
    method: "PUT", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({ endpoint: subscription.endpoint, checkOnly: true }),
  });
  return response.ok && (await response.json()).registered === true;
}

export async function activePushWorker() {
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  if (registration.active) return registration;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new DOMException("Worker activation timed out", "TimeoutError")), 10_000);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}
