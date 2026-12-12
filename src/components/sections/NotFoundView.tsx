import Link from "next/link";
import { SunIllustration } from "@/components/ui/SunIllustration";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Wordmark } from "@/components/ui/Wordmark";

export function NotFoundView({ home = "/", brand, title, body, cta }: {
  home?: string; brand: string; title: string; body: string; cta: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="rounded-b-band bg-bg-warm">
        <Container className="py-4"><Link href={home} className="inline-flex min-h-control items-center"><Wordmark name={brand} /></Link></Container>
      </header>
      <main id="main" className="flex-1">
        <Container className="flex flex-col items-center gap-6 py-16 text-center md:py-20">
          <div className="relative grid size-24 place-items-center font-mono text-3xl font-heavy text-on-bright">
            <SunIllustration className="absolute inset-0" />
            <p className="relative">{"404"}</p>
          </div>
          <h1 className="text-hero-mobile leading-poster md:text-error-poster">{title}</h1>
          <p className="max-w-text text-xl">{body}</p>
          <Link href={home} className={buttonClasses("primary", "px-8 py-4")}>{cta}</Link>
        </Container>
      </main>
    </div>
  );
}
