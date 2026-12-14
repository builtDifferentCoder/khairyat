export default function Loading() {
  return <div aria-hidden="true" aria-busy="true" data-route-skeleton="buddy" className="grid gap-4">
    <div className="skeleton-block h-10 w-3/5 rounded-card bg-surface-soft" />
    <div className="grid gap-2 rounded-card bg-surface p-3">
      <div className="skeleton-block h-12 w-3/5 rounded-control bg-surface-soft" />
      <div className="skeleton-block ms-auto h-12 w-3/5 rounded-control bg-surface-soft" />
    </div>
    <div className="skeleton-block h-12 w-full rounded-control bg-surface-soft" />
    <div className="skeleton-block h-12 w-2/3 rounded-control bg-surface-soft" />
  </div>;
}
