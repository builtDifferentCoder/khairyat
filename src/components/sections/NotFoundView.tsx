import Link from "next/link";
import { AjrakBand } from "@/components/ui/AjrakBand";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Wordmark } from "@/components/ui/Wordmark";

export function NotFoundView({ home = "/", brand, title, body, cta }: {
  home?: string; brand: string; title: string; body: string; cta: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-brand text-text-on-color">
      <header className="bg-ink">
        <Container className="py-4"><Link href={home}><Wordmark name={brand} /></Link></Container>
      </header>
      <main id="main" className="flex-1">
        <Container className="flex flex-col items-start gap-6 py-16 md:py-20">
          <p className="font-mono text-block font-bold">{"404"}</p>
          <h1 className="text-hero-mobile leading-poster md:text-error-poster">{title}</h1>
          <p className="max-w-text text-xl">{body}</p>
          <Link href={home} className={buttonClasses("primary", "px-8 py-4")}>{cta}</Link>
        </Container>
      </main>
      <AjrakBand height="error" />
    </div>
  );
}
