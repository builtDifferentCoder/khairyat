import type { AnchorHTMLAttributes, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

const textLinkClasses = "text-action-text underline-offset-3 hover:text-plum-raised";

type TextLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; children: ReactNode };

/** Text link with the shared link treatment. */
export function TextLink({ href, className, ...props }: TextLinkProps) {
  const classes = cn(textLinkClasses, className);
  if (href.startsWith("/")) return <Link href={href} className={classes} {...props} />;
  return <a href={href} className={classes} {...props} />;
}
