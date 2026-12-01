/**
 * The public site URL, used for metadata, sitemap and robots.
 * 1. NEXT_PUBLIC_SITE_URL, once the custom domain is live (e.g. https://khairyat.com)
 * 2. Vercel's production domain (set automatically on Vercel)
 * 3. localhost for development and tests
 */
export function siteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return new URL(explicit);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return new URL(`https://${vercel}`);
  return new URL("http://localhost:3000");
}
