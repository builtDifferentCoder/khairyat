import { Nunito, Nunito_Sans, Noto_Nastaliq_Urdu } from "next/font/google";

export const display = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  display: "swap",
});

export const sans = Nunito_Sans({
  variable: "--font-nunito-sans",
  subsets: ["latin"],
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
