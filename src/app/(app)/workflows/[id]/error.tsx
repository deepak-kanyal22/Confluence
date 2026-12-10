"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Keeps the app shell in place when a workflow fails to load, so the user can
 * retry or navigate away instead of landing on a bare error page.
 */
export default function WorkflowError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[confluence] workflow failed to load", error);
  }, [error]);

  return (
    <div className="flex min-h-[70dvh] items-center justify-center px-6 py-16">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
          <TriangleAlert className="h-6 w-6" aria-hidden />
        </div>
        <h1 className="mt-5 text-xl font-semibold tracking-tight text-ink-950">
          This workflow could not be opened
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          The saved graph was not loaded. Nothing was changed, so it is safe to
          try again.
        </p>
        {error.digest ? (
          <p className="mt-3 font-mono text-[10px] text-slate-400">
            Reference: {error.digest}
          </p>
        ) : null}
        <div className="mt-6 flex items-center justify-center gap-2">
          <Button onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            Try again
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-ink-800 shadow-sm transition-colors hover:bg-slate-50"
          >
            Back to workflows
          </Link>
        </div>
      </div>
    </div>
  );
}
