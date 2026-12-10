import type { Graph, GraphNode } from "@/lib/domain";
import { depthFor } from "@/lib/graph/analysis";

const COLUMN = 360;
const ROW = 260;
const ORIGIN_X = 40;
const ORIGIN_Y = 140;

/**
 * Deterministic layered layout: depth defines the column, current vertical
 * order defines the row. Good enough to tidy a canvas without a layout engine.
 */
export function layoutGraph(graph: Graph): Graph {
  const depths = depthFor(graph.nodes, graph.edges);
  const columns = new Map<number, GraphNode[]>();

  for (const node of graph.nodes) {
    const depth = depths.get(node.id) ?? 0;
    const column = columns.get(depth) ?? [];
    column.push(node);
    columns.set(depth, column);
  }

  const positions = new Map<string, { x: number; y: number }>();
  for (const [depth, column] of [...columns.entries()].sort(
    (a, b) => a[0] - b[0],
  )) {
    const sorted = [...column].sort((a, b) => a.position.y - b.position.y);
    sorted.forEach((node, index) => {
      positions.set(node.id, {
        x: ORIGIN_X + depth * COLUMN,
        y: ORIGIN_Y + index * ROW,
      });
    });
  }

  return {
    ...graph,
    nodes: graph.nodes.map((node) => ({
      ...node,
      position: positions.get(node.id) ?? node.position,
    })),
  };
}

export type SerialisableNode = {
  id: string;
  type?: string;
  position: { x: number; y: number };
  data?: Record<string, unknown>;
};

export type SerialisableEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
};

/**
 * Convert canvas nodes/edges into the persisted graph. Unknown node types are
 * dropped so a stale client cannot write a graph the engine cannot run.
 */
export function serialiseGraph(
  nodes: SerialisableNode[],
  edges: SerialisableEdge[],
  isKnownType: (type: string) => boolean = () => true,
): Graph {
  const kept = nodes.filter(
    (node): node is SerialisableNode & { type: string } =>
      typeof node.type === "string" && isKnownType(node.type),
  );
  const ids = new Set(kept.map((node) => node.id));

  return {
    version: 1,
    nodes: kept.map((node) => ({
      id: node.id,
      type: node.type as GraphNode["type"],
      position: {
        x: Number.isFinite(node.position?.x) ? node.position.x : 0,
        y: Number.isFinite(node.position?.y) ? node.position.y : 0,
      },
      data: node.data ?? {},
    })),
    edges: edges
      .filter(
        (edge) =>
          ids.has(edge.source) &&
          ids.has(edge.target) &&
          typeof edge.sourceHandle === "string" &&
          typeof edge.targetHandle === "string",
      )
      .map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle as string,
        targetHandle: edge.targetHandle as string,
      })),
  };
}

export function emptyGraph(): Graph {
  return { version: 1, nodes: [], edges: [] };
}

export function edgeId(): string {
  return `e_${crypto.randomUUID().slice(0, 8)}`;
}
