import "server-only";
import type { Prisma } from "@prisma/client";
import type { Graph, RunStatus } from "@/lib/domain";
import { prisma } from "@/lib/db";
import { validateGraph } from "@/lib/graph/analysis";
import { seedGraph } from "@/lib/workflows/templates";
import { previewGraph } from "@/lib/workflows/preview";
import type {
  WorkflowDetail,
  WorkflowSummary,
} from "@/lib/workflows/types";

export class WorkflowError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function countGraph(graph: unknown): { nodeCount: number; edgeCount: number } {
  if (!graph || typeof graph !== "object") {
    return { nodeCount: 0, edgeCount: 0 };
  }
  const candidate = graph as { nodes?: unknown; edges?: unknown };
  return {
    nodeCount: Array.isArray(candidate.nodes) ? candidate.nodes.length : 0,
    edgeCount: Array.isArray(candidate.edges) ? candidate.edges.length : 0,
  };
}

const summarySelect = {
  id: true,
  name: true,
  description: true,
  graph: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { runs: true } },
  runs: {
    take: 1,
    orderBy: { startedAt: "desc" as const },
    select: { status: true },
  },
};

function toSummary(row: {
  id: string;
  name: string;
  description: string | null;
  graph: unknown;
  createdAt: Date;
  updatedAt: Date;
  _count: { runs: number };
  runs: Array<{ status: string }>;
}): WorkflowSummary {
  const counts = countGraph(row.graph);
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    nodeCount: counts.nodeCount,
    edgeCount: counts.edgeCount,
    runCount: row._count.runs,
    lastRunStatus: (row.runs[0]?.status as RunStatus | undefined) ?? null,
    preview: previewGraph(row.graph),
  };
}

export async function listWorkflows(userId: string): Promise<WorkflowSummary[]> {
  const rows = await prisma.workflow.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: summarySelect,
  });
  return rows.map(toSummary);
}

export async function getWorkflow(
  userId: string,
  id: string,
): Promise<WorkflowDetail | null> {
  const row = await prisma.workflow.findFirst({
    where: { id, userId },
    select: summarySelect,
  });
  if (!row) return null;
  return {
    ...toSummary(row),
    graph: row.graph as unknown as Graph,
  };
}

async function uniqueName(userId: string, base: string): Promise<string> {
  const names = new Set(
    (
      await prisma.workflow.findMany({
        where: { userId },
        select: { name: true },
      })
    ).map((row) => row.name),
  );
  if (!names.has(base)) return base;
  let candidate = `${base} copy`;
  let index = 2;
  while (names.has(candidate)) candidate = `${base} copy ${index++}`;
  return candidate;
}

export async function createWorkflow(options: {
  userId: string;
  name?: string;
  description?: string;
  graph?: Graph;
}): Promise<{ id: string; name: string }> {
  const graph = options.graph ?? seedGraph();

  if (options.graph) {
    const issues = validateGraph(graph);
    if (issues.length) {
      throw new WorkflowError(issues[0].message, 422);
    }
  }

  const name = await uniqueName(
    options.userId,
    (options.name?.trim() || "Untitled workflow").slice(0, 120),
  );

  const created = await prisma.workflow.create({
    data: {
      userId: options.userId,
      name,
      description: options.description?.trim() || null,
      graph: graph as unknown as Prisma.InputJsonValue,
    },
    select: { id: true, name: true },
  });
  return created;
}

export async function updateWorkflow(options: {
  userId: string;
  id: string;
  name?: string;
  description?: string | null;
  graph?: Graph;
}): Promise<WorkflowDetail | null> {
  const data: Prisma.WorkflowUpdateManyMutationInput = {};
  if (options.name !== undefined) data.name = options.name;
  if (options.description !== undefined) {
    data.description = options.description?.trim() || null;
  }
  if (options.graph !== undefined) {
    const issues = validateGraph(options.graph);
    if (issues.length) {
      throw new WorkflowError(issues[0].message, 422);
    }
    data.graph = options.graph as unknown as Prisma.InputJsonValue;
  }
  if (!Object.keys(data).length) {
    throw new WorkflowError("Nothing to update", 422);
  }

  const result = await prisma.workflow.updateMany({
    where: { id: options.id, userId: options.userId },
    data,
  });
  if (!result.count) return null;
  return getWorkflow(options.userId, options.id);
}

export async function duplicateWorkflow(
  userId: string,
  id: string,
): Promise<{ id: string; name: string } | null> {
  const source = await prisma.workflow.findFirst({
    where: { id, userId },
    select: { name: true, description: true, graph: true },
  });
  if (!source) return null;

  const graph = source.graph as unknown as Graph;
  const cloned = {
    version: 1 as const,
    nodes: graph.nodes.map((node) => ({
      ...node,
      id: crypto.randomUUID(),
      position: { ...node.position },
      data: JSON.parse(JSON.stringify(node.data)) as Record<string, unknown>,
    })),
    edges: [] as Graph["edges"],
  };
  const idMap = new Map(
    graph.nodes.map((node, index) => [node.id, cloned.nodes[index].id]),
  );
  cloned.edges = graph.edges.map((edge) => ({
    ...edge,
    id: `e_${crypto.randomUUID().slice(0, 8)}`,
    source: idMap.get(edge.source) as string,
    target: idMap.get(edge.target) as string,
  }));

  return createWorkflow({
    userId,
    name: source.name,
    description: source.description ?? undefined,
    graph: cloned,
  });
}

export async function deleteWorkflow(
  userId: string,
  id: string,
): Promise<boolean> {
  const result = await prisma.workflow.deleteMany({ where: { id, userId } });
  return result.count > 0;
}
