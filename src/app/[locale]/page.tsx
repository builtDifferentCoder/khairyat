import { setRequestLocale } from "next-intl/server";
import { Closing } from "@/components/sections/Closing";
import { Faq } from "@/components/sections/Faq";
import { Footer } from "@/components/sections/Footer";
import { Hero } from "@/components/sections/Hero";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { Nav } from "@/components/sections/Nav";
import { NoReplyTimeline } from "@/components/sections/NoReplyTimeline";
import { Pricing } from "@/components/sections/Pricing";
import { WaitlistForm } from "@/components/sections/WaitlistForm";
import { WeekGrid } from "@/components/sections/WeekGrid";

/** Section order from docs/content.md. Bands alternate (never more than two in a row). */
export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <Nav onHome />
      <main id="main">
        <Hero />
        <HowItWorks />
        <WeekGrid />
        <NoReplyTimeline />
        <Pricing />
        <Faq />
        <WaitlistForm />
        <Closing />
      </main>
      <Footer />
    </>
  );
}
