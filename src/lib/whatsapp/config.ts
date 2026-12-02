type Env = Record<string, string | undefined>;

export function sandboxAllowed(env: Env = process.env) {
  return (env.NODE_ENV === "development" || env.NODE_ENV === "test") && !env.VERCEL && !env.VERCEL_ENV;
}

export function simulatorAllowed(env: Env = process.env) {
  return sandboxAllowed(env) && (!env.WHATSAPP_MODE || env.WHATSAPP_MODE === "mock");
}

export function metaConfig(env: Env = process.env) {
  const { WHATSAPP_TOKEN: token, WHATSAPP_PHONE_NUMBER_ID: phoneId, WHATSAPP_GRAPH_VERSION: version,
    WHATSAPP_APP_SECRET: appSecret, WHATSAPP_VERIFY_TOKEN: verifyToken, ACK_SIGNING_SECRET: ackSecret } = env;
  if (env.WHATSAPP_MODE !== "meta" || !token?.trim() || !phoneId || !/^\d+$/.test(phoneId) ||
      !version || !/^v\d+\.\d+$/.test(version) || !appSecret?.trim() || !verifyToken?.trim() || !ackSecret?.trim()) return null;
  return { token, phoneId, version };
}

export function whatsappLive() {
  return metaConfig() !== null || manualEnabled();
}

export function manualEnabled(env: Env = process.env) {
  return env.WHATSAPP_MODE === "manual" && Boolean(env.ACK_SIGNING_SECRET?.trim());
}

let warned = false;
export function warnIfMetaDisabled() {
  if (process.env.WHATSAPP_MODE === "meta" && !whatsappLive() && !warned) {
    warned = true;
    console.warn("[whatsapp] Meta configuration is incomplete. Delivery is disabled.");
  }
}
