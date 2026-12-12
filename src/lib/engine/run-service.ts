import "server-only";
import type { Prisma } from "@prisma/client";
import { asRecord, type Graph, type RunScope } from "@/lib/domain";
import { prisma } from "@/lib/db";
import { executeGraph } from "@/lib/engine/execute";
import { runEvents } from "@/lib/engine/events";
import type {
  NodeInputs,
  RunRecorder,
  ExecuteResult,
} from "@/lib/engine/types";
import { validateGraph } from "@/lib/graph/analysis";
import { resolveScope } from "@/lib/graph/scope";
import { readInputFields } from "@/lib/nodes/definitions";
import { executors } from "@/lib/nodes/executors";
import { graphSchema } from "@/lib/validation";

export class RunError extends Error {
  status: number;
  constructor(message: string, status = 422) {
    super(message);
    this.status = status;
  }
}

export function parseStoredGraph(value: unknown): Graph | null {
  const parsed = graphSchema.safeParse(value);
  if (!parsed.success) return null;
  return parsed.data as Graph;
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? null)) as Prisma.InputJsonValue;
}

class PrismaRunRecorder implements RunRecorder {
  constructor(private readonly runId: string) {}

  async startNode(record: {
    nodeId: string;
    nodeType: string;
    nodeLabel: string;
    inputs: NodeInputs;
    startedAt: Date;
  }): Promise<string> {
    const row = await prisma.nodeRun.create({
      data: {
        runId: this.runId,
        nodeId: record.nodeId,
        nodeType: record.nodeType,
        nodeLabel: record.nodeLabel,
        status: "RUNNING",
        inputs: toJson(record.inputs),
        startedAt: record.startedAt,
      },
      select: { id: true },
    });
    return row.id;
  }

  async finishNode(
    nodeRunId: string,
    patch: {
      status: string;
      output?: Record<string, unknown> | null;
      error?: string | null;
      durationMs?: number | null;
      finishedAt: Date;
    },
  ): Promise<void> {
    await prisma.nodeRun.update({
      where: { id: nodeRunId },
      data: {
        status: patch.status,
        ...(patch.output !== undefined ? { output: toJson(patch.output) } : {}),
        error: patch.error ?? null,
        durationMs: patch.durationMs ?? null,
        finishedAt: patch.finishedAt,
      },
    });
  }

  async updateRun(patch: {
    status: string;
    error?: string | null;
    durationMs?: number | null;
  }): Promise<void> {
    await prisma.run.update({
      where: { id: this.runId },
      data: {
        status: patch.status,
        error: patch.error ?? null,
        durationMs: patch.durationMs ?? null,
        finishedAt: new Date(),
      },
    });
  }
}

/* ── Active run registry (for cancellation) ──────────────────────────────── */

const globalForRuns = globalThis as unknown as {
  __confluenceActiveRuns?: Map<string, AbortController>;
};

const activeRuns =
  globalForRuns.__confluenceActiveRuns ?? new Map<string, AbortController>();
globalForRuns.__confluenceActiveRuns = activeRuns;

export function cancelRun(runId: string): boolean {
  const controller = activeRuns.get(runId);
  if (!controller) return false;
  controller.abort(new DOMException("Cancelled by user", "AbortError"));
  return true;
}

export function isRunActive(runId: string): boolean {
  return activeRuns.has(runId);
}

/* ── Boundary inputs ─────────────────────────────────────────────────────── */

async function resolveBoundaryInputs(options: {
  graph: Graph;
  workflowId: string;
  userId: string;
  boundary: Array<{
    source: string;
    sourceHandle: string;
    target: string;
    targetHandle: string;
  }>;
}): Promise<Record<string, NodeInputs>> {
  const seeds: Record<string, NodeInputs> = {};

  for (const edge of options.boundary) {
    const source = options.graph.nodes.find(
      (node) => node.id === edge.source,
    );
    let value: unknown;

    if (source?.type === "input") {
      const field = readInputFields(source.data).find(
        (item) => item.id === edge.sourceHandle,
      );
      value = field?.value;
    } else {
      const previous = await prisma.nodeRun.findFirst({
        where: {
          nodeId: edge.source,
          status: "SUCCESS",
          run: { workflowId: options.workflowId, userId: options.userId },
        },
        orderBy: { finishedAt: "desc" },
        select: { output: true },
      });
      value = asRecord(previous?.output)[edge.sourceHandle];
    }

    if (value === undefined) continue;
    const nodeSeeds = (seeds[edge.target] ??= {});
    (nodeSeeds[edge.targetHandle] ??= []).push(value);
  }

  return seeds;
}

/* ── Public API ──────────────────────────────────────────────────────────── */

const MAX_ACTIVE_RUNS_PER_USER = 3;
const NODE_TIMEOUT_MS = 120_000;

export async function startRun(options: {
  userId: string;
  workflowId: string;
  graph: Graph;
  scope: RunScope;
  nodeIds: string[];
}): Promise<{ runId: string }> {
  const issues = validateGraph(options.graph);
  if (issues.length) {
    throw new RunError(issues[0].message);
  }

  const resolved = resolveScope(options.graph, options.scope, options.nodeIds);
  if (!resolved.ok) throw new RunError(resolved.error);

  const activeCount = await prisma.run.count({
    where: { userId: options.userId, status: "RUNNING" },
  });
  if (activeCount >= MAX_ACTIVE_RUNS_PER_USER) {
    throw new RunError(
      "You already have three runs in progress. Wait for one to finish.",
      429,
    );
  }

  const seeds = await resolveBoundaryInputs({
    graph: options.graph,
    workflowId: options.workflowId,
    userId: options.userId,
    boundary: resolved.scope.boundary,
  });

  const saved = await prisma.userSettings
    .findUnique({
      where: { userId: options.userId },
      select: { defaultProvider: true, defaultModel: true },
    })
    .catch(() => null);

  const run = await prisma.run.create({
    data: {
      workflowId: options.workflowId,
      userId: options.userId,
      status: "RUNNING",
      scope: options.scope,
    },
    select: { id: true },
  });

  const controller = new AbortController();
  activeRuns.set(run.id, controller);
  const recorder = new PrismaRunRecorder(run.id);

  // Execution continues in the background; the SSE endpoint streams progress.
  void executeGraph({
    runId: run.id,
    userId: options.userId,
    aiDefaults: {
      provider: saved?.defaultProvider ?? "auto",
      model: saved?.defaultModel ?? null,
    },
    nodes: resolved.scope.nodes,
    edges: resolved.scope.edges,
    executors,
    recorder,
    emit: (event) => runEvents.publish(event),
    signal: controller.signal,
    seedInputs: seeds,
    nodeTimeoutMs: NODE_TIMEOUT_MS,
  })
    .catch(async (error: unknown) => {
      console.error("[confluence] run failed", run.id, error);
      const message =
        error instanceof Error ? error.message : "Unexpected execution error";
      await prisma.run
        .update({
          where: { id: run.id },
          data: {
            status: "FAILED",
            error: message.slice(0, 800),
            finishedAt: new Date(),
          },
        })
        .catch(() => {});
      runEvents.publish({
        type: "run:update",
        runId: run.id,
        status: "FAILED",
        error: message.slice(0, 800),
        durationMs: null,
      });
    })
    .finally(() => {
      activeRuns.delete(run.id);
      runEvents.sweep();
    });

  return { runId: run.id };
}

export type { ExecuteResult };
