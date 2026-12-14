import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "danger" | "brand" | "inverse" | "surface";

const base =
  "app-button inline-flex min-h-control items-center justify-center gap-2 rounded-button px-5 py-2 text-md font-bold transition-colors duration-fast ease-standard disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<ButtonVariant, string> = {
  primary: "pressable bg-coral text-on-bright shadow-ledge hover:brightness-95",
  brand: "rounded-control bg-coral text-on-bright hover:brightness-95",
  inverse: "bg-plum text-on-plum",
  surface: "bg-bg text-text",
  secondary: "bg-surface-soft text-text",
  /** Only for irreversible actions (Delete my account). */
  danger: "bg-alert-soft text-alert-text",
};

export function buttonClasses(variant: ButtonVariant = "primary", className?: string): string {
  return cn(base, variants[variant], className);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; children: ReactNode; pending?: boolean };

export function Button({ variant = "primary", className, type = "button", pending, disabled, children, ...props }: ButtonProps) {
  return <button type={type} data-ui-button disabled={disabled || pending} aria-busy={pending || undefined}
    className={buttonClasses(variant, className)} {...props}>
    {pending && <span aria-hidden="true" data-button-spinner className="button-spinner size-4 shrink-0 rounded-full" />}
    {children}
  </button>;
}

type ButtonLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  variant?: ButtonVariant;
  children: ReactNode;
};

/** A link styled as a button. Paths ("/privacy") keep the current language; anchors ("#waitlist") stay on the page. */
export function ButtonLink({ variant = "primary", className, href, ...props }: ButtonLinkProps) {
  const classes = buttonClasses(variant, className);
  if (href.startsWith("/")) return <Link href={href} data-ui-button className={classes} {...props} />;
  return <a href={href} data-ui-button className={classes} {...props} />;
}
