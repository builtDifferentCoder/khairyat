import { Suspense, type ReactNode } from "react";
import { Footer } from "@/components/sections/Footer";
import { Container } from "@/components/ui/Container";
import DashboardLoading from "./loading";

export function DashboardView({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <main className="flex-1">
        <Container className="py-8 md:py-12">{children}</Container>
      </main>
      <Footer band={false} showPreferences={false} />
    </Suspense>
  );
}
