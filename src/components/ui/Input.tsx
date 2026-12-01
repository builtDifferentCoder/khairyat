import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const fieldClasses =
  "h-control w-full rounded-sm border border-border-strong bg-surface px-3 text-md text-text transition-colors duration-fast ease-standard placeholder:text-text-subtle focus:outline-2 focus:outline-offset-2 focus:outline-primary focus:outline-solid aria-invalid:border-alert disabled:cursor-not-allowed disabled:bg-bg-subtle disabled:text-text-subtle";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClasses, className)} {...props} />;
}
