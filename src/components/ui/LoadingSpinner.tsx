import { cn } from "@/lib/cn";

export function LoadingSpinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-5 shrink-0 border-2 border-current border-e-transparent", className)}
    />
  );
}
