import { Faq } from "@/components/sections/Faq";
import { FinalCta } from "@/components/sections/FinalCta";
import { Footer } from "@/components/sections/Footer";
import { Hero } from "@/components/sections/Hero";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { Nav } from "@/components/sections/Nav";
import { NoReplyTimeline } from "@/components/sections/NoReplyTimeline";
import { Pricing } from "@/components/sections/Pricing";
import { WaitlistForm } from "@/components/sections/WaitlistForm";
import { WeeklyStatus } from "@/components/sections/WeeklyStatus";

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:rounded-md focus:bg-paper-0 focus:p-4"
      >
        Skip to content
      </a>
      <Nav onHome />
      <main id="main">
        <Hero />
        <HowItWorks />
        <WeeklyStatus />
        <NoReplyTimeline />
        <Pricing />
        <Faq />
        <WaitlistForm />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
