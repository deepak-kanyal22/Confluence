import type { NodeType } from "@/lib/domain";
import { isNodeType } from "@/lib/nodes/definitions";
import type { WorkflowPreview } from "@/lib/workflows/types";

const MAX_PREVIEW_NODES = 40;
const MAX_PREVIEW_EDGES = 80;

/** A compact, serialisable subset of a graph for dashboard thumbnails. */
export function previewGraph(graph: unknown): WorkflowPreview {
  const candidate = (graph ?? {}) as { nodes?: unknown; edges?: unknown };
  if (!Array.isArray(candidate.nodes)) return { nodes: [], edges: [] };

  const nodes = candidate.nodes
    .flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const raw = item as Record<string, unknown>;
      if (typeof raw.id !== "string" || !isNodeType(raw.type)) return [];
      const position = (raw.position ?? {}) as Record<string, unknown>;
      return [
        {
          id: raw.id,
          type: raw.type as NodeType,
          x: typeof position.x === "number" ? position.x : 0,
          y: typeof position.y === "number" ? position.y : 0,
        },
      ];
    })
    .slice(0, MAX_PREVIEW_NODES);

  const ids = new Set(nodes.map((node) => node.id));
  const edges = (Array.isArray(candidate.edges) ? candidate.edges : [])
    .flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const raw = item as Record<string, unknown>;
      if (
        typeof raw.source !== "string" ||
        typeof raw.target !== "string" ||
        !ids.has(raw.source) ||
        !ids.has(raw.target)
      ) {
        return [];
      }
      return [{ source: raw.source, target: raw.target }];
    })
    .slice(0, MAX_PREVIEW_EDGES);

  return { nodes, edges };
}
