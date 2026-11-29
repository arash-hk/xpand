// Loading placeholders shaped like the real content, used as <Suspense> fallbacks.

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`animate-shimmer rounded-lg bg-[linear-gradient(90deg,var(--color-canvas)_25%,var(--color-subtle)_50%,var(--color-canvas)_75%)] bg-[length:200%_100%] ${className}`}
    />
  );
}

export function StatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-card border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="size-9 rounded-[10px]" />
          </div>
          <Skeleton className="mt-5 h-8 w-20" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 8, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface" role="status" aria-label="در حال بارگذاری">
      <div className="flex items-center justify-between gap-3 p-4">
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="hidden h-10 w-64 sm:block" />
      </div>
      <div className="h-11 border-y border-line bg-subtle" />
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-6 border-b border-line px-5 py-4 last:border-0">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          {Array.from({ length: cols - 1 }, (_, c) => (
            <Skeleton key={c} className="hidden h-4 w-24 md:block" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function FormSkeleton({ fields = 6, bare }: { fields?: number; bare?: boolean }) {
  return (
    <div className={bare ? "" : "rounded-card border border-line bg-surface p-6"}>
      <div className="grid gap-5 sm:grid-cols-2">
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-6 h-10 w-32" />
    </div>
  );
}

export function GridSkeleton({ tiles = 18 }: { tiles?: number }) {
  return (
    <div className="rounded-card border border-line bg-surface p-5">
      <Skeleton className="mb-4 h-5 w-32" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: tiles }, (_, i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
