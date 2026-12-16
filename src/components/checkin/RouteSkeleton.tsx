import { cn } from "@/lib/cn";

type Screen = "streaks" | "inbox" | "today" | "people" | "watching" | "settings" | "club" | "add-person" |
  "setup-time" | "setup-push" | "setup-person" | "admin-overview" | "admin-users" | "admin-detail" |
  "admin-club" | "admin-club-settings";

function Block({ className }: { className: string }) {
  return <div className={cn("skeleton-block rounded-card bg-surface-soft", className)} />;
}

function Rows({ count, className }: { count: number; className: string }) {
  return <div className={cn("grid gap-3", className)}>{Array.from({ length: count }, (_, index) =>
    <Block key={index} className="h-20" />)}</div>;
}

export function RouteSkeleton({ screen, showTitle = true }: { screen: Screen; showTitle?: boolean }) {
  const admin = screen.startsWith("admin-");
  const setup = screen.startsWith("setup-");
  return (
    <div aria-busy="true" aria-hidden="true" data-route-skeleton={screen}
      data-warm-screen={screen === "today" || screen === "inbox" || undefined}
      className={cn("flex w-full flex-col gap-5", admin && "content-shell mx-auto px-6 py-8 md:py-12",
        setup && "mx-auto min-h-dvh max-w-app px-5 py-6 md:px-6 md:py-10",
        screen === "inbox" && "mx-auto max-w-text",
        screen === "add-person" && "max-w-app")}>
      {setup && <Block className="h-8 w-32" />}
      {screen === "today" && <Block className="h-5 w-2/3 min-w-24 md:w-1/3" />}
      {showTitle && <Block className="h-10 w-2/3 min-w-24 md:h-12 md:w-1/3" />}
      {screen === "today" ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-12">
          <div className="flex flex-col items-center gap-5 md:rounded-card md:bg-surface md:p-6 lg:col-span-7 xl:flex-row">
            <Block className="size-app-sun max-w-full rounded-full md:size-dashboard-sun xl:shrink-0" />
            <Block className="h-28 w-full" />
          </div>
          <Rows count={4} className="hidden rounded-card bg-surface p-6 md:grid lg:col-span-5" />
          <Block className="hidden h-24 md:col-span-full md:block" />
        </div>
      ) : screen === "settings" ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-12">
          <Rows count={4} className="lg:col-span-7" />
          <Rows count={3} className="lg:col-span-5" />
        </div>
      ) : screen === "people" || screen === "watching" ? (
        <>
          {showTitle && <Block className="h-5 w-4/5 md:w-1/2" />}
          <Rows count={screen === "people" ? 5 : 3} className="md:grid-cols-2" />
          {screen === "people" && <Block className="h-control" />}
        </>
      ) : screen === "streaks" ? (
        <><Block className="h-28" /><Rows count={6} className="gap-1" /></>
      ) : screen === "club" ? (
        <>
          <Block className="h-control w-4/5 md:w-1/2" />
          <Rows count={9} className="grid-cols-3 lg:grid-cols-4" />
        </>
      ) : screen === "admin-club" ? (
        <>
          <div className="flex flex-wrap gap-2"><Block className="h-control w-24" /><Block className="h-control w-24" /><Block className="h-control w-24" /></div>
          <Rows count={6} className="lg:grid-cols-3" />
        </>
      ) : admin ? (
        <Rows count={screen === "admin-overview" ? 8 : 5} className={screen === "admin-overview" ? "grid-cols-2 lg:grid-cols-4" : ""} />
      ) : (
        <>
          <Block className="h-5 w-4/5" />
          <Rows count={screen === "setup-push" ? 2 : 4} className="" />
          <Block className="h-control" />
        </>
      )}
    </div>
  );
}
