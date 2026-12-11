import type { NodeType } from "@/lib/domain";
import type { WorkflowPreview } from "@/lib/workflows/types";

const COLORS: Record<NodeType, { fill: string; stroke: string }> = {
  input: { fill: "#ccfbf1", stroke: "#0d9488" },
  template: { fill: "#fef3c7", stroke: "#d97706" },
  crop: { fill: "#e0f2fe", stroke: "#0284c7" },
  llm: { fill: "#ede9fe", stroke: "#7c3aed" },
  response: { fill: "#ffe4e6", stroke: "#e11d48" },
};

const WIDTH = 320;
const HEIGHT = 168;
const NODE_W = 54;
const NODE_H = 30;
const PAD_X = 26;
const PAD_Y = 22;

/**
 * Tiny SVG rendering of a workflow graph. Positions are normalised into the
 * viewBox so graphs of any size produce a readable thumbnail.
 */
export function WorkflowThumbnail({
  preview,
  className,
}: {
  preview: WorkflowPreview;
  className?: string;
}) {
  const { nodes, edges } = preview;

  if (!nodes.length) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 text-[10px] text-slate-400 ${className ?? ""}`}
      >
        Empty graph
      </div>
    );
  }

  const xs = nodes.map((node) => node.x);
  const ys = nodes.map((node) => node.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);

  const points = new Map(
    nodes.map((node) => {
      const cx =
        nodes.length === 1
          ? WIDTH / 2
          : PAD_X + ((node.x - minX) / spanX) * (WIDTH - PAD_X * 2);
      const cy =
        nodes.length === 1
          ? HEIGHT / 2
          : PAD_Y + ((node.y - minY) / spanY) * (HEIGHT - PAD_Y * 2);
      return [node.id, { cx, cy }];
    }),
  );

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={className}
      role="img"
      aria-label={`Workflow preview with ${nodes.length} nodes`}
      preserveAspectRatio="xMidYMid meet"
    >
      {edges.map((edge, index) => {
        const from = points.get(edge.source);
        const to = points.get(edge.target);
        if (!from || !to) return null;
        const midX = (from.cx + to.cx) / 2;
        return (
          <path
            key={`${edge.source}-${edge.target}-${index}`}
            d={`M ${from.cx} ${from.cy} C ${midX} ${from.cy}, ${midX} ${to.cy}, ${to.cx} ${to.cy}`}
            fill="none"
            stroke="#cbd5e1"
            strokeWidth={1.4}
          />
        );
      })}
      {nodes.map((node) => {
        const point = points.get(node.id);
        if (!point) return null;
        const colors = COLORS[node.type] ?? COLORS.template;
        return (
          <g key={node.id}>
            <rect
              x={point.cx - NODE_W / 2}
              y={point.cy - NODE_H / 2}
              width={NODE_W}
              height={NODE_H}
              rx={7}
              fill="#ffffff"
              stroke="#e2e8f0"
              strokeWidth={1}
            />
            <rect
              x={point.cx - NODE_W / 2 + 5}
              y={point.cy - NODE_H / 2 + 5}
              width={NODE_W - 10}
              height={10}
              rx={3}
              fill={colors.fill}
            />
            <rect
              x={point.cx - NODE_W / 2 + 5}
              y={point.cy - NODE_H / 2 + 9}
              width={3}
              height={NODE_H - 14}
              rx={1.5}
              fill={colors.stroke}
            />
            <rect
              x={point.cx - NODE_W / 2 + 12}
              y={point.cy - NODE_H / 2 + 19}
              width={NODE_W - 24}
              height={3.5}
              rx={1.75}
              fill="#e2e8f0"
            />
            <rect
              x={point.cx - NODE_W / 2 + 12}
              y={point.cy - NODE_H / 2 + 24}
              width={(NODE_W - 24) * 0.6}
              height={3.5}
              rx={1.75}
              fill="#eef2f6"
            />
          </g>
        );
      })}
    </svg>
  );
}
