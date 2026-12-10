"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronDown,
  Clock,
  History,
  Loader2,
  RefreshCw,
  Search,
  Workflow as WorkflowIcon,
} from "lucide-react";
import { ResultValue } from "@/components/workflow/result-value";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import type { NodeRunView, RunDetail, RunSummary } from "@/lib/workflows/types";
import { formatDuration, relativeTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const STATUS_FILTERS = [
  { value: "all", label: "All statuses" },
  { value: "SUCCESS", label: "Succeeded" },
  { value: "FAILED", label: "Failed" },
  { value: "PARTIAL", label: "Partial" },
  { value: "RUNNING", label: "Running" },
  { value: "CANCELLED", label: "Cancelled" },
];

async function api<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error ?? `Request failed (${response.status})`);
  }
  return data;
}

function RunRow({
  run,
  onOpen,
}: {
  run: RunSummary;
  onOpen: (run: RunSummary) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(run)}
        className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50/70 sm:grid-cols-[auto_minmax(0,1.5fr)_minmax(0,0.8fr)_auto_auto_auto] sm:px-4"
      >
        <StatusBadge status={run.status} />

        <span className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700">
            <WorkflowIcon className="h-3 w-3" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium text-ink-900">
              {run.workflow.name}
            </span>
            <span className="block text-[10px] text-slate-400 sm:hidden">
              {relativeTime(run.startedAt)} · {formatDuration(run.durationMs)}
            </span>
          </span>
        </span>

        <span className="hidden text-[11px] text-slate-500 sm:block">
          {run.scope === "FULL"
            ? "Full workflow"
            : run.scope === "SINGLE"
              ? "Single node"
              : "Partial"}
          <span className="block text-[10px] text-slate-400">
            {run.nodeCount} node{run.nodeCount === 1 ? "" : "s"}
          </span>
        </span>

        <span className="hidden items-center gap-1 font-mono text-[11px] text-slate-500 sm:flex">
          <Clock className="h-3 w-3 text-slate-300" aria-hidden />
          {formatDuration(run.durationMs)}
        </span>

        <span className="hidden text-right text-[11px] text-slate-400 sm:block">
          {relativeTime(run.startedAt)}
        </span>

        <ArrowUpRight
          className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500"
          aria-hidden
        />
      </button>
    </li>
  );
}

function NodeRun({ node }: { node: NodeRunView }) {
  const [expanded, setExpanded] = useState(false);
  const result = node.output?.result ?? node.output;

  return (
    <li className="rounded-xl border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2.5 px-3 py-2 text-left"
      >
        <StatusBadge status={node.status} showDot={node.status !== "RUNNING"} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12px] font-medium text-ink-800">
            {node.nodeLabel}
          </span>
          <span className="block text-[10px] capitalize text-slate-400">
            {node.nodeType}
          </span>
        </span>
        <span className="font-mono text-[10px] text-slate-400">
          {formatDuration(node.durationMs)}
        </span>
      </button>

      {expanded ? (
        <div className="space-y-2 border-t border-slate-100 px-3 py-2.5">
          {node.error ? (
            <p className="break-words rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] leading-relaxed text-rose-700">
              {node.error}
            </p>
          ) : null}
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Output
            </p>
            <div className="mt-1">
              {result === undefined || result === null ? (
                <p className="text-[11px] italic text-slate-400">No output</p>
              ) : (
                <ResultValue value={result} copyable />
              )}
            </div>
          </div>
          {node.inputs && Object.keys(node.inputs).length ? (
            <details className="text-[11px] text-slate-500">
              <summary className="cursor-pointer select-none font-medium text-slate-500">
                Inputs
              </summary>
              <div className="mt-1">
                <ResultValue value={node.inputs} />
              </div>
            </details>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function RunsView({
  initialRuns,
  initialCursor,
}: {
  initialRuns: RunSummary[];
  initialCursor: string | null;
}) {
  const [runs, setRuns] = useState(initialRuns);
  const [cursor, setCursor] = useState(initialCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [refreshing, setRefreshing] = useState(false);
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const detailRequest = useRef(0);

  const hasRunning = runs.some((run) => run.status === "RUNNING");

  const refresh = useMemo(
    () =>
      async (quiet = false) => {
        if (!quiet) setRefreshing(true);
        try {
          const data = await api<{
            runs: RunSummary[];
            nextCursor: string | null;
          }>("/api/runs?limit=60");
          setRuns(data.runs);
          setCursor(data.nextCursor);
        } catch (error) {
          if (!quiet) {
            toast.error(
              "Could not refresh runs",
              error instanceof Error ? error.message : undefined,
            );
          }
        } finally {
          if (!quiet) setRefreshing(false);
        }
      },
    [],
  );

  useEffect(() => {
    if (!hasRunning) return;
    const timer = window.setInterval(() => void refresh(true), 4000);
    return () => window.clearInterval(timer);
  }, [hasRunning, refresh]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return runs.filter((run) => {
      if (status !== "all" && run.status !== status) return false;
      if (!needle) return true;
      return `${run.workflow.name} ${run.id} ${run.status}`
        .toLowerCase()
        .includes(needle);
    });
  }, [runs, query, status]);

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await api<{
        runs: RunSummary[];
        nextCursor: string | null;
      }>(`/api/runs?limit=60&before=${encodeURIComponent(cursor)}`);
      setRuns((previous) => {
        const seen = new Set(previous.map((run) => run.id));
        return [...previous, ...data.runs.filter((run) => !seen.has(run.id))];
      });
      setCursor(data.nextCursor);
    } catch (error) {
      toast.error(
        "Could not load older runs",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setLoadingMore(false);
    }
  }

  async function openRun(run: RunSummary) {
    const request = ++detailRequest.current;
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const data = await api<{ run: RunDetail }>(`/api/runs/${run.id}`);
      if (detailRequest.current === request) setDetail(data.run);
    } catch (error) {
      toast.error(
        "Could not load that run",
        error instanceof Error ? error.message : undefined,
      );
      if (detailRequest.current === request) setDetailOpen(false);
    } finally {
      if (detailRequest.current === request) setDetailLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-950">
            Runs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Every execution across your workflows, with per-node results.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void refresh()}
          disabled={refreshing}
        >
          <RefreshCw
            className={cn("h-4 w-4", refreshing && "animate-spin")}
            aria-hidden
          />
          Refresh
        </Button>
      </div>

      <div className="mt-6 flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
        <div className="relative max-w-xs flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by workflow or run id…"
            className="h-9 pl-9 text-[13px]"
            aria-label="Search runs"
          />
        </div>
        <Select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="h-9 w-full text-[13px] sm:w-44"
          aria-label="Filter by status"
        >
          {STATUS_FILTERS.map((filter) => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </Select>
        <p className="text-[11px] text-slate-400 sm:ml-auto">
          {filtered.length} of {runs.length} run{runs.length === 1 ? "" : "s"}
          {hasRunning ? " · live" : ""}
        </p>
      </div>

      {filtered.length ? (
        <>
          <ul className="mt-4 space-y-2">
            {filtered.map((run) => (
              <RunRow key={run.id} run={run} onOpen={openRun} />
            ))}
          </ul>
          {cursor ? (
            <div className="mt-4 flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadMore()}
                loading={loadingMore}
                disabled={loadingMore}
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                Load older runs
              </Button>
            </div>
          ) : null}
        </>
      ) : runs.length ? (
        <div className="mt-6">
          <EmptyState
            compact
            icon={<Search className="h-4 w-4" />}
            title="No runs match those filters"
            description="Try a different workflow name or status."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                }}
              >
                Clear filters
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-6">
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="No runs yet"
            description="Open a workflow and run it to see execution history here."
            action={
              <Link href="/dashboard">
                <Button size="sm">Go to workflows</Button>
              </Link>
            }
          />
        </div>
      )}

      <Dialog
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detail?.workflow.name ?? "Run detail"}
        description={
          detail
            ? `${relativeTime(detail.startedAt)} · ${detail.scope.toLowerCase()} run · ${formatDuration(detail.durationMs)}`
            : "Loading the execution snapshot…"
        }
        size="lg"
        footer={
          detail ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDetailOpen(false)}
              >
                Close
              </Button>
              <Link href={`/workflows/${detail.workflow.id}`}>
                <Button size="sm">
                  Open workflow
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </Link>
            </>
          ) : undefined
        }
      >
        {detailLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[12px] text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading run…
          </div>
        ) : detail ? (
          <div className="space-y-3 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={detail.status} />
              <span className="text-[11px] text-slate-400">
                {detail.nodeRuns.length} node
                {detail.nodeRuns.length === 1 ? "" : "s"} recorded
              </span>
            </div>

            {detail.error ? (
              <p className="break-words rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-[11px] leading-relaxed text-rose-700">
                {detail.error}
              </p>
            ) : null}

            {detail.nodeRuns.length ? (
              <ul className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
                {detail.nodeRuns.map((node) => (
                  <NodeRun key={node.nodeId} node={node} />
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-[12px] text-slate-400">
                This run has no recorded nodes.
              </p>
            )}
          </div>
        ) : (
          <p className="py-10 text-center text-[12px] text-slate-400">
            Run not found.
          </p>
        )}
      </Dialog>
    </div>
  );
}
