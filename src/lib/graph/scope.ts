import type { Graph, GraphEdge, GraphNode, RunScope } from "@/lib/domain";

export type BoundaryInput = {
  target: string;
  targetHandle: string;
  source: string;
  sourceHandle: string;
};

export type ResolvedScope = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Edges crossing into the selection; the caller resolves their values. */
  boundary: BoundaryInput[];
  targetIds: Set<string>;
};

export type ScopeResult =
  | { ok: true; scope: ResolvedScope }
  | { ok: false; error: string };

/**
 * Select the subgraph a run should execute. FULL runs everything; SINGLE and
 * PARTIAL run only the requested nodes, with dependencies satisfied from the
 * boundary edges (resolved by the API from stored inputs or previous outputs).
 */
export function resolveScope(
  graph: Graph,
  scope: RunScope,
  nodeIds: string[] = [],
): ScopeResult {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));

  if (scope === "FULL") {
    return {
      ok: true,
      scope: {
        nodes: graph.nodes,
        edges: graph.edges,
        boundary: [],
        targetIds: new Set(graph.nodes.map((node) => node.id)),
      },
    };
  }

  const selected = [...new Set(nodeIds)].filter((id) => byId.has(id));
  if (!selected.length) {
    return { ok: false, error: "Select at least one node to run" };
  }
  if (scope === "SINGLE" && selected.length !== 1) {
    return { ok: false, error: "A single run takes exactly one node" };
  }

  const targetIds = new Set(selected);
  const nodes = graph.nodes.filter((node) => targetIds.has(node.id));
  const edges = graph.edges.filter(
    (edge) => targetIds.has(edge.source) && targetIds.has(edge.target),
  );
  const boundary = graph.edges
    .filter((edge) => targetIds.has(edge.target) && !targetIds.has(edge.source))
    .map((edge) => ({
      target: edge.target,
      targetHandle: edge.targetHandle,
      source: edge.source,
      sourceHandle: edge.sourceHandle,
    }));

  return {
    ok: true,
    scope: { nodes, edges, boundary, targetIds },
  };
}

/** Which node ids are reachable downstream from a starting point. */
export function downstreamOf(edges: GraphEdge[], nodeId: string): Set<string> {
  const map = new Map<string, string[]>();
  for (const edge of edges) {
    map.set(edge.source, [...(map.get(edge.source) ?? []), edge.target]);
  }
  const seen = new Set<string>();
  const stack = [nodeId];
  while (stack.length) {
    const current = stack.pop() as string;
    for (const next of map.get(current) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      stack.push(next);
    }
  }
  return seen;
}
