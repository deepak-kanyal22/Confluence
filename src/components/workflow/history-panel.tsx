"use client";

import { ArrowRight, History, RefreshCw } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { RunSummary } from "@/lib/workflows/types";
import { formatDuration, relativeTime } from "@/lib/utils/format";

export function HistoryPanel({
  runs,
  loading,
  onRefresh,
  onOpen,
}: {
  runs: RunSummary[];
  loading: boolean;
  onRefresh: () => void;
  onOpen: (runId: string) => void;
}) {
  return (
    <div className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-900">History</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            The last 40 runs of this workflow.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRefresh}
          aria-label="Refresh run history"
        >
          <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
        </Button>
      </div>

      {runs.length ? (
        <ul className="space-y-1.5">
          {runs.map((run) => (
            <li key={run.id}>
              <button
                type="button"
                onClick={() => onOpen(run.id)}
                className="group flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <StatusBadge status={run.status} showDot={run.status !== "RUNNING"} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-medium text-ink-800">
                    {relativeTime(run.startedAt)}
                  </span>
                  <span className="block text-[10px] text-slate-400">
                    {run.scope.toLowerCase()} run · {run.nodeCount} node
                    {run.nodeCount === 1 ? "" : "s"} ·{" "}
                    {formatDuration(run.durationMs)}
                  </span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : loading ? (
        <p className="py-8 text-center text-[11px] text-slate-400">Loading runs…</p>
      ) : (
        <EmptyState
          compact
          icon={<History className="h-4 w-4" />}
          title="No runs yet"
          description="Run this workflow to build a history of results."
        />
      )}
    </div>
  );
}
