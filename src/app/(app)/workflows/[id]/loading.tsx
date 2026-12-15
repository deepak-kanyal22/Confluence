import { Skeleton } from "@/components/ui/skeleton";

export default function WorkflowLoading() {
  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col lg:h-dvh">
      <span className="sr-only">Workflow editor is loading</span>
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-2 sm:px-3">
        <Skeleton className="h-8 w-8 rounded-lg" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
        <div className="ml-auto hidden items-center gap-2 sm:flex">
          <Skeleton className="h-8 w-28 rounded-full" />
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-16" />
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1 bg-slate-50">
          <div className="absolute inset-0 dot-grid opacity-60" aria-hidden />
          <div className="relative flex h-full items-center justify-center gap-10 px-6">
            <div className="w-[220px] rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="mt-3 h-9 w-full" />
              <Skeleton className="mt-2 h-3 w-2/3" />
            </div>
            <div className="hidden w-[220px] rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:block">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="mt-3 h-12 w-full" />
            </div>
          </div>
        </div>
        <div className="hidden w-[350px] shrink-0 border-l border-slate-200 bg-white p-4 lg:block">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="mt-4 h-40 w-full rounded-xl" />
          <Skeleton className="mt-4 h-4 w-24" />
          <Skeleton className="mt-2 h-11 w-full" />
          <Skeleton className="mt-2 h-11 w-full" />
        </div>
      </div>
    </div>
  );
}
