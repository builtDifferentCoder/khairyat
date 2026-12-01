import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

const LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

export function Nav() {
  return (
    <header className="border-b border-line-200">
      <Container className="flex h-nav items-center justify-between gap-4">
        <Link href="/" className="font-display text-2xl font-semibold text-green-700 no-underline">
          Khairiyat
        </Link>
        <nav aria-label="Main" className="flex items-center gap-8">
          <ul className="hidden items-center gap-8 md:flex">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="text-md font-medium text-ink-900 hover:text-green-700">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <ButtonLink href="#waitlist" className="px-4 md:px-6">
            Join the waitlist
          </ButtonLink>
        </nav>
      </Container>
    </header>
  );
}
