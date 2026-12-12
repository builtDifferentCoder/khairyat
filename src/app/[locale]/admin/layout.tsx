import type { Metadata } from "next";
import type { ReactNode } from "react";
import messages from "../../../../messages/en.json";

export const metadata: Metadata = { title: messages.admin.title, robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
