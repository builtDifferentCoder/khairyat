import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { CONTACT_EMAIL } from "@/lib/site";

export function Footer() {
  return (
    <footer className="border-t border-line-200 py-12">
      <Container className="flex flex-col gap-4 text-sm text-ink-700">
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <li>Khairiyat © 2026</li>
          <li>
            <Link href="/privacy" className="text-green-700 underline">
              Privacy Policy
            </Link>
          </li>
          <li>
            <Link href="/terms" className="text-green-700 underline">
              Terms
            </Link>
          </li>
          <li>
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-green-700 underline">
              {CONTACT_EMAIL}
            </a>
          </li>
        </ul>
        <p className="font-medium text-ink-900">Khairiyat is not an emergency or medical service.</p>
      </Container>
    </footer>
  );
}
