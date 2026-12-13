import { Nunito, Nunito_Sans, Outfit } from "next/font/google";

export const wordmark = Outfit({ subsets: ["latin"], weight: "800", display: "swap" });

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
