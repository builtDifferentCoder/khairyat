import { Nunito, Nunito_Sans } from "next/font/google";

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
