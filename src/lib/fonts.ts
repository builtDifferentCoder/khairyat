import { Anton, IBM_Plex_Mono, Noto_Nastaliq_Urdu, Public_Sans } from "next/font/google";

export const display = Anton({
  variable: "--font-anton",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const sans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
  display: "swap",
});

/** Times, days, prices, counts and step numbers. */
export const mono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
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
