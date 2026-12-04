import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "danger" | "brand" | "inverse";

const base =
  "inline-flex min-h-control items-center justify-center gap-2 px-5 py-2 text-md font-bold no-underline transition-colors duration-fast ease-standard disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<ButtonVariant, string> = {
  primary: "rule-control border-current bg-ink text-text-on-color hover:bg-indigo",
  brand: "bg-brand text-text-on-color hover:bg-ink",
  inverse: "bg-light-panel text-text-on-warning hover:underline",
  secondary: "rule-control border-border-strong bg-transparent text-text hover:bg-bg-subtle",
  /** Only for irreversible actions (Delete my account). */
  danger: "rule-control border-alert bg-transparent text-alert-text hover:bg-bg-subtle",
};

export function buttonClasses(variant: ButtonVariant = "primary", className?: string): string {
  return cn(base, variants[variant], className);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; children: ReactNode };

export function Button({ variant = "primary", className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, className)} {...props} />;
}

type ButtonLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  variant?: ButtonVariant;
  children: ReactNode;
};

/** A link styled as a button. Paths ("/privacy") keep the current language; anchors ("#waitlist") stay on the page. */
export function ButtonLink({ variant = "primary", className, href, ...props }: ButtonLinkProps) {
  const classes = buttonClasses(variant, className);
  if (href.startsWith("/")) return <Link href={href} className={classes} {...props} />;
  return <a href={href} className={classes} {...props} />;
}
