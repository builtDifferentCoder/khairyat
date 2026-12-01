import { IBM_Plex_Mono, Noto_Nastaliq_Urdu, Schibsted_Grotesk } from "next/font/google";

/** Headings and body: one family, hierarchy from size and weight. */
export const sans = Schibsted_Grotesk({
  variable: "--font-schibsted-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

/** Times, days, prices, counts and step numbers. */
export const mono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

/**
 * Urdu. Only attached to <html> when the locale is `ur`, and never preloaded,
 * so English pages never download it.
 */
export const nastaliq = Noto_Nastaliq_Urdu({
  variable: "--font-noto-nastaliq-urdu",
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});
