import type { Metadata } from "next";
import { Fraunces, Hanken_Grotesk, Noto_Nastaliq_Urdu } from "next/font/google";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

const hanken = Hanken_Grotesk({
  variable: "--font-hanken-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const nastaliq = Noto_Nastaliq_Urdu({
  variable: "--font-noto-nastaliq-urdu",
  subsets: ["arabic"],
  weight: ["400", "600"],
  display: "swap",
  preload: false,
});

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
    <html lang="en" className={`${fraunces.variable} ${hanken.variable} ${nastaliq.variable} antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
