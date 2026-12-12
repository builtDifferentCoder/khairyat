export function AppSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto flex min-h-dvh w-full max-w-app flex-col gap-5 px-5 py-8">
      <div aria-hidden="true" className="h-10 w-40 rounded-tile bg-surface-soft" />
      <div aria-hidden="true" className="h-16 w-full rounded-card bg-surface-soft" />
      <div aria-hidden="true" className="h-36 w-full rounded-card bg-surface-soft" />
      <div aria-hidden="true" className="h-control w-full rounded-button bg-surface-soft" />
    </div>
  );
}
