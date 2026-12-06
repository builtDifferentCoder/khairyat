import { cn } from "@/lib/cn";

export function SunIllustration({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block aspect-square rounded-full bg-sun", className)} />;
}
