import { SITE_URL } from "./site";

export function authOrigin(origin: string) {
  // Production and previews always return to the verified host.
  if (!process.env.VERCEL && (process.env.NODE_ENV === "test" ||
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin))) return origin;
  return SITE_URL;
}

export function browserPolicy(nonce: string, development: boolean) {
  return [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic' https://challenges.cloudflare.com" + (development ? " 'unsafe-eval'" : ""),
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.sentry.io https://challenges.cloudflare.com" + (development ? " ws://localhost:* ws://127.0.0.1:*" : ""),
    "frame-src https://challenges.cloudflare.com",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'", "object-src 'none'",
    ...(development ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

// Bound actual bytes even if a client sends no Content-Length.
export async function limitedText(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  let size = 0;
  let text = "";
  const decoder = new TextDecoder("utf-8", {fatal:true});
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value,{stream:true});
    }
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export async function limitedJson(request: Request, limit = 4096): Promise<unknown> {
  const text = await limitedText(request, limit);
  try { return text ? JSON.parse(text) : null; } catch { return null; }
}
