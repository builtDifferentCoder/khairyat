import { useId } from "react";
import { cn } from "@/lib/cn";

const silhouette = "M12 1.5a8.5 8.5 0 0 0-8.5 8.5v12.5l2.8-2.1 2.9 2.1 2.8-2.1 2.8 2.1 2.9-2.1 2.8 2.1V10A8.5 8.5 0 0 0 12 1.5z";

export function GhostAvatar({ letter, variant = "default", className }: {
  letter: string; variant?: "default" | "buddy" | "ghosted" | "glowing"; className?: string;
}) {
  const fill = variant === "ghosted" ? "fill-ghost-closed" : variant === "buddy" ? "fill-ghost-buddy" : "fill-ghost-avatar";
  return (
    <span aria-hidden="true" className={cn("relative grid size-16 shrink-0 place-items-center font-display text-2xl font-heavy text-on-bright",
      variant === "ghosted" && "text-text-muted opacity-55", variant === "glowing" && "rounded-full ring-2 ring-ghost-mint", className)}>
      <svg className={cn("absolute inset-0 size-full", fill)} viewBox="0 0 24 24" focusable="false">
        <path d={silhouette} />
      </svg>
      <span className="relative">{letter}</span>
    </span>
  );
}

export function GhostPattern() {
  const id = useId();
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 size-full" focusable="false">
      <defs>
        <pattern id={id} width="150" height="170" patternUnits="userSpaceOnUse">
          <path d={silhouette} className="fill-ghost-ink opacity-5" transform="translate(18 20) rotate(-12 12 12) scale(1.6)" />
          <path d={silhouette} className="fill-ghost-mint opacity-5" transform="translate(96 92) rotate(10 12 12) scale(1.1)" />
          <path d={silhouette} className="fill-ghost-ink opacity-5" transform="translate(20 118) rotate(6 12 12) scale(.8)" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
