import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const fieldClasses =
  "min-h-control w-full rule-control rounded-input border-border-strong bg-surface px-4 py-2 text-md text-text transition-colors duration-fast ease-standard placeholder:text-text-muted focus-visible:outline-coral aria-invalid:border-alert-text aria-invalid:bg-alert-soft disabled:cursor-not-allowed disabled:bg-bg-warm disabled:text-text-muted";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClasses, className)} {...props} />;
}
