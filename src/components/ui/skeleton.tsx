import { cn } from "@/lib/utils/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-lg bg-slate-200/70",
        className,
      )}
      aria-hidden
    />
  );
}

/** Shared route-level placeholder for the authenticated pages. */
export function PageSkeleton({
  title,
  rows = 4,
}: {
  title: string;
  rows?: number;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <span className="sr-only">{title} is loading</span>
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-72 max-w-[70vw]" />
        </div>
        <Skeleton className="h-8 w-24" />
      </div>
      <div className="mt-6 border-b border-slate-200 pb-4">
        <Skeleton className="h-9 w-full max-w-xs" />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
          >
            <Skeleton className="h-24 w-full" />
            <Skeleton className="mt-3 h-4 w-2/3" />
            <Skeleton className="mt-2 h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Placeholder rows for the runs list. */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <span className="sr-only">Runs are loading</span>
      <div className="space-y-2">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-4 w-80 max-w-[70vw]" />
      </div>
      <div className="mt-6 border-b border-slate-200 pb-4">
        <Skeleton className="h-9 w-full max-w-xs" />
      </div>
      <div className="mt-4 space-y-2">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
          >
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-4 flex-1 max-w-[240px]" />
            <Skeleton className="ml-auto hidden h-3 w-16 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
