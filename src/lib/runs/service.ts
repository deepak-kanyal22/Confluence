import "server-only";
import { prisma } from "@/lib/db";
import type { NodeRunView, RunDetail, RunSummary } from "@/lib/workflows/types";

const summarySelect = {
  id: true,
  status: true,
  scope: true,
  durationMs: true,
  error: true,
  startedAt: true,
  finishedAt: true,
  workflow: { select: { id: true, name: true } },
  _count: { select: { nodeRuns: true } },
};

type SummaryRow = {
  id: string;
  status: string;
  scope: string;
  durationMs: number | null;
  error: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  workflow: { id: string; name: string };
  _count: { nodeRuns: number };
};

function toSummary(row: SummaryRow): RunSummary {
  return {
    id: row.id,
    status: row.status,
    scope: row.scope,
    durationMs: row.durationMs,
    error: row.error,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    nodeCount: row._count.nodeRuns,
    workflow: row.workflow,
  };
}

/**
 * Newest-first run summaries. `before` is a run id used as an exclusive cursor;
 * ordering includes the id so runs started in the same millisecond stay stable.
 */
export async function listRuns(
  userId: string,
  options: { limit?: number; workflowId?: string; before?: string } = {},
): Promise<RunSummary[]> {
  const limit = Math.min(100, Math.max(1, options.limit ?? 40));
  const rows = await prisma.run.findMany({
    where: {
      userId,
      ...(options.workflowId ? { workflowId: options.workflowId } : {}),
    },
    orderBy: [{ startedAt: "desc" }, { id: "desc" }],
    take: limit,
    ...(options.before
      ? { cursor: { id: options.before }, skip: 1 }
      : {}),
    select: summarySelect,
  });
  return rows.map(toSummary);
}

/** The cursor for the next page, or null when the page was not full. */
export function nextRunCursor(runs: RunSummary[], limit: number): string | null {
  return runs.length === limit ? runs[runs.length - 1]?.id ?? null : null;
}

export async function getRunDetail(
  userId: string,
  runId: string,
): Promise<RunDetail | null> {
  const row = await prisma.run.findFirst({
    where: { id: runId, userId },
    select: {
      ...summarySelect,
      workflowId: true,
      nodeRuns: {
        orderBy: [{ startedAt: "asc" }, { id: "asc" }],
        select: {
          nodeId: true,
          nodeType: true,
          nodeLabel: true,
          status: true,
          inputs: true,
          output: true,
          error: true,
          durationMs: true,
          startedAt: true,
          finishedAt: true,
        },
      },
    },
  });
  if (!row) return null;

  const nodeRuns: NodeRunView[] = row.nodeRuns.map((node) => ({
    nodeId: node.nodeId,
    nodeType: node.nodeType,
    nodeLabel: node.nodeLabel ?? node.nodeType,
    status: node.status as NodeRunView["status"],
    inputs: (node.inputs ?? {}) as Record<string, unknown[]>,
    output: (node.output ?? null) as Record<string, unknown> | null,
    error: node.error,
    durationMs: node.durationMs,
    startedAt: node.startedAt?.toISOString() ?? null,
    finishedAt: node.finishedAt?.toISOString() ?? null,
  }));

  return {
    ...toSummary(row),
    workflowId: row.workflowId,
    nodeRuns,
  };
}
