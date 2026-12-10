"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[confluence] unhandled UI error", error);
  }, [error]);

  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
        <TriangleAlert className="h-6 w-6" aria-hidden />
      </div>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink-950">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
        The page could not finish loading. Your saved workflows are unaffected.
        Try again, and if the problem persists check the server logs.
      </p>
      {error.digest ? (
        <p className="mt-3 font-mono text-[10px] text-slate-400">
          Reference: {error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex items-center gap-2">
        <Button onClick={reset}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          Try again
        </Button>
        <a
          href="/dashboard"
          className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-ink-800 shadow-sm transition-colors hover:bg-slate-50"
        >
          Back to workflows
        </a>
      </div>
    </main>
  );
}
