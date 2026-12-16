import { privatePaths } from "./src/lib/private-paths";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs/config";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** Security headers for every response. */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
];

const nextConfig: NextConfig = {
  // Per-request CSP nonces cannot be shared with a prerendered shell.
  devIndicators: false,
  experimental: { globalNotFound: true, serverActions: {bodySizeLimit:"128kb"} },
  poweredByHeader: false,
  // The DSN is a public ingest address. A single Vercel value configures both runtimes.
  env: {
    NEXT_PUBLIC_SENTRY_DSN: process.env.SENTRY_DSN ?? "",
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || "",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...privatePaths.flatMap(segment => ["", "/en"].map(prefix => ({
        source: prefix + "/" + segment + "/:path*",
        headers: [{key:"X-Robots-Tag", value:"noindex, nofollow"}],
      }))),
      { source: "/sw.js", headers: [{ key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
};

const config = withNextIntl(nextConfig);
export default process.env.SENTRY_DSN ? withSentryConfig(config, { sourcemaps: { disable: true }, telemetry: false }) : config;
