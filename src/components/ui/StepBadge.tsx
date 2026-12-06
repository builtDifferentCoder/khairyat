import { cn } from "@/lib/cn";

const tones = ["bg-sun", "bg-coral", "bg-ok"] as const;

export function StepBadge({ number }: { number: number }) {
  return (
    <span aria-hidden="true" className={cn("grid size-step shrink-0 place-items-center rounded-badge font-mono text-step font-heavy text-on-bright", tones[(number - 1) % tones.length])}>
      {number}
    </span>
  );
}
