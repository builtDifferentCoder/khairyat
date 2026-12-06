import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "danger" | "brand" | "inverse" | "surface";

const base =
  "inline-flex min-h-control items-center justify-center gap-2 rounded-button px-5 py-2 text-md font-bold no-underline transition-colors duration-fast ease-standard disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<ButtonVariant, string> = {
  primary: "pressable bg-coral text-on-bright shadow-ledge hover:brightness-95",
  brand: "rounded-control bg-coral text-on-bright hover:brightness-95",
  inverse: "bg-plum text-on-plum hover:underline",
  surface: "bg-bg text-text hover:underline",
  secondary: "bg-surface-soft text-text hover:underline",
  /** Only for irreversible actions (Delete my account). */
  danger: "bg-alert-soft text-alert-text hover:underline",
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
