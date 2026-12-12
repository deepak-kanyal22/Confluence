import { MarkerType, type Edge, type Node } from "@xyflow/react";
import {
  PORT_COLORS,
  type Graph,
  type GraphNode,
  type NodeType,
  type PortType,
} from "@/lib/domain";
import { serialiseGraph } from "@/lib/graph/layout";
import {
  findPort,
  isNodeType,
  isProtectedNode,
  portsForNode,
} from "@/lib/nodes/definitions";

export type CanvasNode = Node<Record<string, unknown>, NodeType>;

function graphNodeFromCanvas(node: CanvasNode): GraphNode | null {
  if (!node.type || !isNodeType(node.type)) return null;
  return { id: node.id, type: node.type, position: node.position, data: node.data };
}

export function toCanvasNode(node: GraphNode): CanvasNode {
  return {
    id: node.id,
    type: node.type,
    position: { ...node.position },
    data: { ...node.data },
    deletable: !isProtectedNode(node),
  };
}

export function toCanvasNodes(graph: Graph): CanvasNode[] {
  return graph.nodes.map(toCanvasNode);
}

export function edgeAppearance(portType: PortType | undefined): {
  style: { stroke: string; strokeWidth: number };
  markerEnd: {
    type: MarkerType;
    width: number;
    height: number;
    color: string;
  };
} {
  const color = portType ? PORT_COLORS[portType] : "#94a3b8";
  return {
    style: { stroke: color, strokeWidth: 1.8 },
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 15,
      height: 15,
      color,
    },
  };
}

export function toCanvasEdges(
  graph: Graph,
  nodes: CanvasNode[] = toCanvasNodes(graph),
): Edge[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  return graph.edges.map((edge) => {
    const source = byId.get(edge.source);
    const port = source ? findPort(source, "outputs", edge.sourceHandle) : null;
    return {
      ...edge,
      type: "smoothstep",
      ...edgeAppearance(port?.type),
    };
  });
}

/** Convert canvas state back into the persisted graph shape. */
export function nodesToGraph(nodes: CanvasNode[], edges: Edge[]): Graph {
  return serialiseGraph(nodes, edges, isNodeType);
}

/**
 * Drop connections whose handles no longer exist after a structural edit
 * (a removed input field, a renamed template variable). Returns the number
 * removed so the caller can tell the user.
 */
export function pruneInvalidEdges(
  nodes: CanvasNode[],
  edges: Edge[],
): { edges: Edge[]; removed: number } {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const kept = edges.filter((edge) => {
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    if (!source || !target) return false;
    const sourceNode = graphNodeFromCanvas(source);
    const targetNode = graphNodeFromCanvas(target);
    if (!sourceNode || !targetNode) return false;
    if (!edge.sourceHandle || !edge.targetHandle) return false;
    return Boolean(
      findPort(sourceNode, "outputs", edge.sourceHandle) &&
        findPort(targetNode, "inputs", edge.targetHandle),
    );
  });
  return { edges: kept, removed: edges.length - kept.length };
}

export function portsForCanvasNode(node: CanvasNode) {
  const graphNode = graphNodeFromCanvas(node);
  if (!graphNode) return { inputs: [], outputs: [] };
  return portsForNode(graphNode);
}
