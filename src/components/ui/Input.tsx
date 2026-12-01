import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const fieldClasses =
  "h-12 w-full rounded-sm border-thin border-line-300 bg-paper-0 px-4 text-md text-ink-900 transition-colors duration-fast ease-standard placeholder:text-ink-500 focus:border-green-700 focus:outline-solid focus:outline-focus focus:outline-green-700 aria-invalid:border-status-alert disabled:cursor-not-allowed disabled:bg-paper-100 disabled:text-ink-500";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClasses, className)} {...props} />;
}
