import type { Metadata } from "next";
import { mono, sans } from "@/lib/fonts";
import { THEME_SCRIPT } from "@/lib/theme";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const TITLE = "Khairiyat — A daily WhatsApp check-in for parents who live alone";
const DESCRIPTION =
  "Every morning your parent gets one WhatsApp message. One tap says they're fine. If they don't reply, you'll know within hours, not days.";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Khairiyat", title: TITLE, description: DESCRIPTION, locale: "en" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="system"
      // The inline script below may change data-theme before React hydrates.
      suppressHydrationWarning
      className={`${sans.variable} ${mono.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
