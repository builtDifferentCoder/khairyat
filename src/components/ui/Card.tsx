import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type CardProps = HTMLAttributes<HTMLDivElement> & { elevated?: boolean };

export function Card({ elevated = false, className, ...props }: CardProps) {
  return (
    <div
      className={cn("rounded-md border-thin border-line-200 bg-paper-0 p-6", elevated && "shadow-card", className)}
      {...props}
    />
  );
}
