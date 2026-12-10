/** Domain vocabulary shared by the canvas, API, engine and database. */

export type PortType = "text" | "image" | "number" | "json" | "any";

export type PortDefinition = {
  id: string;
  label: string;
  type: PortType;
  required?: boolean;
  multiple?: boolean;
};

export type NodeType = "input" | "llm" | "crop" | "template" | "response";

export type GraphNode = {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  data: Record<string, unknown>;
};

export type GraphEdge = {
  id: string;
  source: string;
  sourceHandle: string;
  target: string;
  targetHandle: string;
};

export type Graph = {
  version: 1;
  nodes: GraphNode[];
  edges: GraphEdge[];
};

export type NodeStatus =
  | "PENDING"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED"
  | "SKIPPED"
  | "CANCELLED";

export type RunStatus =
  | "PENDING"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED"
  | "PARTIAL"
  | "CANCELLED";

export type RunScope = "FULL" | "PARTIAL" | "SINGLE";

export type InputField = {
  id: string;
  key: string;
  label: string;
  type: "text" | "image";
  value: string;
};

export type LlmProviderChoice = "auto" | "gemini" | "openai" | "ollama";

export const PORT_COLORS: Record<PortType, string> = {
  text: "#d97706",
  image: "#0284c7",
  number: "#db2777",
  json: "#7c3aed",
  any: "#7c3aed",
};

export const STATUS_LABEL: Record<string, string> = {
  PENDING: "Queued",
  RUNNING: "Running",
  SUCCESS: "Succeeded",
  FAILED: "Failed",
  PARTIAL: "Partial",
  SKIPPED: "Skipped",
  CANCELLED: "Cancelled",
};

/** Loose runtime guards for values that arrive from the database as JSON. */
export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : fallback;
}

export function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
