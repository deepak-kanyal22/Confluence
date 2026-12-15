"use client";

import {
  CirclePlay,
  Clock,
  Loader2,
  Play,
  Square,
  TriangleAlert,
  Zap,
} from "lucide-react";
import { ResultValue } from "@/components/workflow/result-value";
import type { NodeRuntime } from "@/components/workflow/runtime-context";
import type { AiStatus } from "@/components/workflow/types";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { RunStatus } from "@/lib/domain";
import type { CanvasNode } from "@/lib/workflow/canvas";
import { formatDuration, relativeTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export type RunInfo = {
  id: string;
  status: RunStatus | "idle";
  error: string | null;
  durationMs: number | null;
  startedAt: string | null;
  scope: string | null;
};

const TERMINAL = new Set(["SUCCESS", "FAILED", "PARTIAL", "CANCELLED"]);

export function RunPanel({
  info,
  runtime,
  nodes,
  hasSelection,
  ai,
  running,
  onRun,
  onRunSelected,
  onCancel,
  onSelectNode,
}: {
  info: RunInfo | null;
  runtime: Record<string, NodeRuntime>;
  nodes: CanvasNode[];
  hasSelection: boolean;
  ai: AiStatus | null;
  running: boolean;
  onRun: () => void;
  onRunSelected: () => void;
  onCancel: () => void;
  onSelectNode: (nodeId: string) => void;
}) {
  const idle = !info || info.status === "idle";
  const responseNode = nodes.find((node) => node.type === "response");
  const result = responseNode ? runtime[responseNode.id]?.output?.result : undefined;
  const hasLlm = nodes.some((node) => node.type === "llm");
  const providerMissing = ai ? !ai.available : false;

  const tracked = Object.keys(runtime).length;
  const total = info?.scope && info.scope !== "FULL" ? tracked || 1 : nodes.length;
  const finishedCount = Object.values(runtime).filter((item) =>
    TERMINAL.has(item.status),
  ).length;
  const percent = total > 0 ? Math.round((finishedCount / total) * 100) : 0;

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-900">Run</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {idle
              ? "Execute the graph and inspect each node."
              : info?.startedAt
                ? `Started ${relativeTime(info.startedAt)}`
                : "Running"}
          </p>
        </div>
        {info && !idle ? <StatusBadge status={info.status} /> : null}
      </div>

      {idle ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center">
          <Zap className="mx-auto h-5 w-5 text-slate-400" aria-hidden />
          <p className="mt-2 text-[12px] font-medium text-ink-800">
            Ready when you are
          </p>
          <p className="mx-auto mt-1 max-w-[230px] text-[11px] leading-relaxed text-slate-500">
            Nodes start as soon as their inputs are ready. Results stream into
            this panel.
          </p>
          {running ? (
            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              Starting the run…
            </p>
          ) : (
            <div className="mt-4 flex flex-col items-center gap-2">
              <Button size="sm" onClick={onRun}>
                <Play className="h-3.5 w-3.5" aria-hidden />
                Run workflow
              </Button>
              {hasSelection ? (
                <Button size="sm" variant="secondary" onClick={onRunSelected}>
                  <CirclePlay className="h-3.5 w-3.5" aria-hidden />
                  Run selected node
                </Button>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between gap-3 text-[11px] text-slate-500">
              <span className="font-medium text-ink-800">
                {finishedCount} of {total} nodes finished
              </span>
              <span className="font-mono">{formatDuration(info.durationMs)}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  info.status === "FAILED"
                    ? "bg-rose-500"
                    : info.status === "PARTIAL"
                      ? "bg-amber-500"
                      : "bg-brand-500",
                )}
                style={{ width: `${Math.max(4, Math.min(100, percent))}%` }}
              />
            </div>
            {running ? (
              <Button
                size="sm"
                variant="secondary"
                className="mt-3 w-full"
                onClick={onCancel}
              >
                <Square className="h-3 w-3 fill-current" aria-hidden />
                Cancel run
              </Button>
            ) : (
              <Button size="sm" className="mt-3 w-full" onClick={onRun}>
                <Play className="h-3.5 w-3.5" aria-hidden />
                Run again
              </Button>
            )}
          </div>

          {info.error ? (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2.5">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden />
              <p className="break-words text-[11px] leading-relaxed text-rose-700">
                {info.error}
              </p>
            </div>
          ) : null}

          {result !== undefined && result !== null ? (
            <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-brand-800">
                Result
              </p>
              <ResultValue value={result} copyable />
            </div>
          ) : null}
        </>
      )}

      {hasLlm && providerMissing ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-[11px] leading-relaxed text-amber-800">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          No AI provider configured. LLM nodes will fail with an actionable
          message; the rest of the graph still runs.
        </div>
      ) : null}

      <div className="space-y-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Nodes
        </p>
        {nodes.map((node) => {
          const nodeRuntime = runtime[node.id];
          const status = nodeRuntime?.status ?? "PENDING";
          const label =
            typeof node.data.label === "string" && node.data.label.trim()
              ? node.data.label
              : typeof node.type === "string"
                ? node.type
                : "Node";
          return (
            <details
              key={node.id}
              className="group rounded-lg border border-slate-200 bg-white"
            >
              <summary className="flex cursor-pointer list-none items-center gap-2 px-2.5 py-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300 group-open:bg-brand-500" />
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    onSelectNode(node.id);
                  }}
                  className="min-w-0 flex-1 truncate text-left text-[11px] font-medium text-ink-800 hover:text-brand-700"
                  title="Select on canvas"
                >
                  {label}
                </button>
                {nodeRuntime?.durationMs ? (
                  <span className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                    <Clock className="h-3 w-3" aria-hidden />
                    {formatDuration(nodeRuntime.durationMs)}
                  </span>
                ) : null}
                <StatusBadge status={status} showDot={false} className="!px-1.5" />
              </summary>
              <div className="space-y-2 border-t border-slate-100 px-2.5 py-2">
                {nodeRuntime?.error ? (
                  <p className="break-words text-[11px] leading-relaxed text-rose-600">
                    {nodeRuntime.error}
                  </p>
                ) : null}
                {nodeRuntime?.inputs && Object.keys(nodeRuntime.inputs).length ? (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Inputs
                    </p>
                    <ResultValue value={nodeRuntime.inputs} className="mt-1" />
                  </div>
                ) : null}
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Output
                  </p>
                  <div className="mt-1">
                    {nodeRuntime?.output ? (
                      <ResultValue value={nodeRuntime.output} copyable />
                    ) : (
                      <p className="text-[11px] italic text-slate-400">
                        {status === "PENDING"
                          ? "Waiting to start"
                          : status === "RUNNING"
                            ? "Running…"
                            : "No output"}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </details>
          );
        })}
      </div>

      {running ? (
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          Streaming node events…
        </p>
      ) : null}
    </div>
  );
}
