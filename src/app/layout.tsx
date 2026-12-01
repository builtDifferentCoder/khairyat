import type { ReactNode } from "react";

/**
 * The real root layout (with <html>) is src/app/[locale]/layout.tsx, which knows the
 * language and direction. This pass-through exists because src/app/not-found.tsx
 * (for requests outside any locale) needs a layout at the root.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
