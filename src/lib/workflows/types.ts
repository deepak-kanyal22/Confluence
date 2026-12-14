import type { Graph, NodeStatus, NodeType, RunStatus } from "@/lib/domain";

export type WorkflowPreviewNode = {
  id: string;
  type: NodeType;
  x: number;
  y: number;
};

export type WorkflowPreview = {
  nodes: WorkflowPreviewNode[];
  edges: Array<{ source: string; target: string }>;
};

export type WorkflowSummary = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  nodeCount: number;
  edgeCount: number;
  runCount: number;
  lastRunStatus: RunStatus | null;
  preview: WorkflowPreview;
};

export type WorkflowDetail = WorkflowSummary & { graph: Graph };

export type RunSummary = {
  id: string;
  status: string;
  scope: string;
  durationMs: number | null;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
  nodeCount: number;
  workflow: { id: string; name: string };
};

export type NodeRunView = {
  nodeId: string;
  nodeType: string;
  nodeLabel: string;
  status: NodeStatus;
  inputs: Record<string, unknown[]>;
  output: Record<string, unknown> | null;
  error: string | null;
  durationMs: number | null;
  startedAt: string | null;
  finishedAt: string | null;
};

export type RunSnapshot = {
  id: string;
  workflowId: string;
  status: string;
  scope: string;
  error: string | null;
  durationMs: number | null;
  startedAt: string;
  finishedAt: string | null;
};

export type RunDetail = RunSummary & {
  workflowId: string;
  nodeRuns: NodeRunView[];
};
