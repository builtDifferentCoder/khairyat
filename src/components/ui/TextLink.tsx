import type { AnchorHTMLAttributes, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

export const textLinkClasses = "text-action-text underline underline-offset-3 hover:text-plum-raised";

type TextLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; children: ReactNode };

/** Body-copy link: primary colour, underline always visible, 3px offset. */
export function TextLink({ href, className, ...props }: TextLinkProps) {
  const classes = cn(textLinkClasses, className);
  if (href.startsWith("/")) return <Link href={href} className={classes} {...props} />;
  return <a href={href} className={classes} {...props} />;
}
