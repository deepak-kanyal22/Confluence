import type { Graph, GraphEdge, GraphNode, PortType } from "@/lib/domain";
import { findPort, isNodeType, isProtectedNode } from "@/lib/nodes/definitions";

export function nodeMap(nodes: GraphNode[]): Map<string, GraphNode> {
  return new Map(nodes.map((node) => [node.id, node]));
}

export function adjacency(edges: GraphEdge[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const edge of edges) {
    const list = map.get(edge.source);
    if (list) list.push(edge.target);
    else map.set(edge.source, [edge.target]);
  }
  return map;
}

/** Would adding source -> target create a cycle? */
export function wouldCreateCycle(
  edges: GraphEdge[],
  source: string,
  target: string,
): boolean {
  if (source === target) return true;
  const map = adjacency(edges);
  const stack = [target];
  const seen = new Set<string>();
  while (stack.length) {
    const current = stack.pop() as string;
    if (current === source) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const next of map.get(current) ?? []) stack.push(next);
  }
  return false;
}

/** Kahn's algorithm; returns the ids that form cycles (empty when a DAG). */
export function findCycle(nodes: GraphNode[], edges: GraphEdge[]): string[] {
  const indegree = new Map<string, number>();
  for (const node of nodes) indegree.set(node.id, 0);
  for (const edge of edges) {
    if (!indegree.has(edge.target)) continue;
    indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
  }

  const map = adjacency(edges);
  const queue = [...indegree.entries()]
    .filter(([, degree]) => degree === 0)
    .map(([id]) => id);

  let visited = 0;
  while (queue.length) {
    const current = queue.shift() as string;
    visited += 1;
    for (const next of map.get(current) ?? []) {
      if (!indegree.has(next)) continue;
      const degree = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, degree);
      if (degree === 0) queue.push(next);
    }
  }

  if (visited === nodes.length) return [];
  return [...indegree.entries()]
    .filter(([, degree]) => degree > 0)
    .map(([id]) => id);
}

/** Longest-path depth from a source; used by the auto-layout command. */
export function depthFor(nodes: GraphNode[], edges: GraphEdge[]): Map<string, number> {
  const incoming = new Map<string, string[]>();
  for (const node of nodes) incoming.set(node.id, []);
  for (const edge of edges) {
    incoming.get(edge.target)?.push(edge.source);
  }

  const memo = new Map<string, number>();
  const visiting = new Set<string>();

  const visit = (id: string): number => {
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    if (visiting.has(id)) return 0; // cycle guard; validation reports it properly
    visiting.add(id);
    const parents = incoming.get(id) ?? [];
    const depth = parents.length
      ? Math.max(...parents.map((parent) => visit(parent))) + 1
      : 0;
    visiting.delete(id);
    memo.set(id, depth);
    return depth;
  };

  for (const node of nodes) visit(node.id);
  return memo;
}

export function typesCompatible(source: PortType, target: PortType): boolean {
  if (source === "any" || target === "any") return true;
  return source === target;
}

export type ConnectionCheck =
  | { ok: true }
  | { ok: false; reason: string };

export function checkConnection(
  graph: Pick<Graph, "nodes" | "edges">,
  connection: {
    source?: string | null;
    sourceHandle?: string | null;
    target?: string | null;
    targetHandle?: string | null;
  },
): ConnectionCheck {
  const { source, target, sourceHandle, targetHandle } = connection;
  if (!source || !target || !sourceHandle || !targetHandle) {
    return { ok: false, reason: "Incomplete connection" };
  }
  if (source === target) return { ok: false, reason: "A node cannot feed itself" };

  const byId = nodeMap(graph.nodes);
  const sourceNode = byId.get(source);
  const targetNode = byId.get(target);
  if (!sourceNode || !targetNode) {
    return { ok: false, reason: "Unknown node" };
  }

  const output = findPort(sourceNode, "outputs", sourceHandle);
  const input = findPort(targetNode, "inputs", targetHandle);
  if (!output || !input) return { ok: false, reason: "Unknown port" };
  if (!typesCompatible(output.type, input.type)) {
    return { ok: false, reason: `${output.type} cannot feed ${input.type}` };
  }

  const duplicate = graph.edges.some(
    (edge) =>
      edge.source === source &&
      edge.target === target &&
      edge.sourceHandle === sourceHandle &&
      edge.targetHandle === targetHandle,
  );
  if (duplicate) return { ok: false, reason: "Already connected" };

  if (wouldCreateCycle(graph.edges, source, target)) {
    return { ok: false, reason: "That connection would create a loop" };
  }

  return { ok: true };
}

export type GraphIssue = { nodeId?: string; message: string };

export function validateGraph(graph: Graph): GraphIssue[] {
  const issues: GraphIssue[] = [];
  if (!graph.nodes.length) {
    issues.push({ message: "The workflow has no nodes" });
    return issues;
  }

  const seen = new Set<string>();
  for (const node of graph.nodes) {
    if (!isNodeType(node.type)) {
      issues.push({ nodeId: node.id, message: `Unknown node type "${node.type}"` });
    }
    if (seen.has(node.id)) {
      issues.push({ nodeId: node.id, message: "Duplicate node id" });
    }
    seen.add(node.id);
  }

  const byId = nodeMap(graph.nodes);
  const edgeIds = new Set<string>();
  for (const edge of graph.edges) {
    if (edgeIds.has(edge.id)) issues.push({ message: "Duplicate edge id" });
    edgeIds.add(edge.id);

    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    if (!source || !target) {
      issues.push({ message: "An edge points at a missing node" });
      continue;
    }
    const output = findPort(source, "outputs", edge.sourceHandle);
    const input = findPort(target, "inputs", edge.targetHandle);
    if (!output) {
      issues.push({
        nodeId: source.id,
        message: `Missing output "${edge.sourceHandle}"`,
      });
    }
    if (!input) {
      issues.push({
        nodeId: target.id,
        message: `Missing input "${edge.targetHandle}"`,
      });
    }
    if (output && input && !typesCompatible(output.type, input.type)) {
      issues.push({
        nodeId: target.id,
        message: `"${output.label}" cannot feed "${input.label}"`,
      });
    }
  }

  const cycle = findCycle(graph.nodes, graph.edges);
  if (cycle.length) {
    issues.push({ message: "The workflow contains a loop" });
  }

  // Exactly one inputs and one response node keeps runs unambiguous.
  const inputs = graph.nodes.filter((node) => node.type === "input");
  const responses = graph.nodes.filter((node) => node.type === "response");
  if (inputs.length !== 1) {
    issues.push({ message: "A workflow needs exactly one Inputs node" });
  }
  if (responses.length !== 1) {
    issues.push({ message: "A workflow needs exactly one Response node" });
  }

  return issues;
}

export function protectedNodeIds(graph: Pick<Graph, "nodes">): Set<string> {
  return new Set(
    graph.nodes.filter((node) => isProtectedNode(node)).map((node) => node.id),
  );
}
