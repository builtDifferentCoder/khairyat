import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { Link } from "@/i18n/navigation";
import { AccountForm } from "./AccountForm";

export function AccountPage({ mode, name, notices }: { mode: "login" | "signup" | "recover" | "google"; name?: string; notices?: ReactNode }) {
  return <main id="main" className="min-h-dvh has-data-key-card:bg-bg-warm">
    <div className="mx-auto flex min-h-dvh w-full max-w-login-form flex-col gap-5 px-6 py-5 md:min-h-0 md:py-10">
      <AccountForm mode={mode} name={name} notices={notices} brand={
        <Link href={mode === "google" ? "/today" : "/"} className="app-button inline-flex min-h-control items-center self-start"><Logo className="text-xl" /></Link>
      } />
    </div>
  </main>;
}
