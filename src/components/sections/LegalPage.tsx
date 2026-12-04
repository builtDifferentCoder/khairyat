import { getTranslations } from "next-intl/server";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { Footer } from "./Footer";
import { Nav } from "./Nav";

const LINKS = ["/privacy", "/terms"] as const;

export async function LegalPage({ title, current, children }: { title: string; current: (typeof LINKS)[number]; children: ReactNode }) {
  const t = await getTranslations("legal");
  const footer = await getTranslations("footer");
  const app = await getTranslations("app");
  const sections = Children.toArray(children).filter(
    (child): child is ReactElement<{ id: string; children: ReactNode }> => isValidElement(child) && child.type === "h2",
  );
  return (
    <>
      <Nav />
      <main id="main">
        <header className="bg-indigo pt-12 pb-10 text-text-on-color md:pt-18 md:pb-14">
          <Container className="space-y-6">
            <div className="flex w-fit rule-control border-current">
              {LINKS.map((href) => (
                <Link key={href} href={href} aria-current={href === current ? "page" : undefined}
                  className={cn("px-5 py-2 font-bold hover:underline", href === current && "bg-light-panel text-text-on-warning")}
                >
                  {footer(href === "/privacy" ? "privacy" : "terms")}
                </Link>
              ))}
            </div>
            <h1 className="text-page-mobile md:text-closing">{title}</h1>
            <p className="font-mono text-sm">{t("updated", { date: t("date") })}</p>
          </Container>
        </header>
        <Container className="grid gap-8 py-12 md:grid-cols-4 md:gap-14 md:pb-24 md:pt-14">
          <nav aria-label={t("contents")} className="self-start border-t-4 border-border-strong pt-3">
            <p className="font-bold">{t("contents")}</p>
            <ol className="mt-3 divide-y divide-border border-b border-border">
              {sections.map(({ props }, i) => (
                <li key={props.id} className="py-2 text-md">
                  <a href={`#${props.id}`} className="hover:underline">
                    <span className="font-mono">{i + 1}{"."}</span>{" "}{props.children}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <article className="legal-prose min-w-0 max-w-text md:col-span-3">
            {current === "/privacy" && <div className="bg-brand p-6 font-bold text-text-on-color">{app("emergency")}</div>}
            {Children.map(children, (child) => {
              if (!isValidElement<{ id: string; children: ReactNode }>(child) || child.type !== "h2") return child;
              const number = sections.findIndex(({ props }) => props.id === child.props.id) + 1;
              return <h2 id={child.props.id}><span className="font-mono">{number}{"."}</span>{" "}{child.props.children}</h2>;
            })}
          </article>
        </Container>
      </main>
      <Footer band={false} />
    </>
  );
}
