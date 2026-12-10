import type {
  GraphEdge,
  GraphNode,
  NodeStatus,
  RunStatus,
} from "@/lib/domain";

export type NodeInputs = Record<string, unknown[]>;

export type AiDefaults = {
  provider: string;
  model: string | null;
};

export type NodeExecutionContext = {
  node: GraphNode;
  /** Incoming values grouped by target handle. Multi-connect handles keep order. */
  inputs: NodeInputs;
  signal: AbortSignal;
  /** Owner of the run; scopes uploads created by image nodes. */
  userId: string;
  /** The owner's saved defaults, used when a node asks for "auto". */
  aiDefaults?: AiDefaults;
};

export type NodeExecutor = (
  context: NodeExecutionContext,
) => Promise<Record<string, unknown>>;

export type ExecutorMap = Record<string, NodeExecutor | undefined>;

export type NodeStarted = {
  type: "node:start";
  runId: string;
  nodeId: string;
  nodeType: string;
  nodeLabel: string;
  inputs: NodeInputs;
  startedAt: string;
};

export type NodeFinished = {
  type: "node:finish";
  runId: string;
  nodeId: string;
  nodeType: string;
  nodeLabel: string;
  status: NodeStatus;
  output: Record<string, unknown> | null;
  error: string | null;
  durationMs: number;
  startedAt: string | null;
  finishedAt: string;
};

export type RunUpdated = {
  type: "run:update";
  runId: string;
  status: RunStatus;
  error: string | null;
  durationMs: number | null;
};

export type EngineEvent = NodeStarted | NodeFinished | RunUpdated;
export type Emit = (event: EngineEvent) => void;

/** Persistence boundary so the scheduler can run against any storage. */
export interface RunRecorder {
  startNode(record: {
    nodeId: string;
    nodeType: string;
    nodeLabel: string;
    inputs: NodeInputs;
    startedAt: Date;
  }): Promise<string>;
  finishNode(
    nodeRunId: string,
    patch: {
      status: NodeStatus;
      output?: Record<string, unknown> | null;
      error?: string | null;
      durationMs?: number | null;
      finishedAt: Date;
    },
  ): Promise<void>;
  updateRun(patch: {
    status: RunStatus;
    error?: string | null;
    durationMs?: number | null;
  }): Promise<void>;
}

export type ExecuteOptions = {
  runId: string;
  userId: string;
  aiDefaults?: AiDefaults;
  nodes: GraphNode[];
  edges: GraphEdge[];
  executors: ExecutorMap;
  recorder: RunRecorder;
  emit?: Emit;
  signal?: AbortSignal;
  /** Values arriving from outside the executed subgraph, keyed by node id. */
  seedInputs?: Record<string, NodeInputs>;
  concurrency?: number;
  nodeTimeoutMs?: number;
};

export type ExecuteResult = {
  status: RunStatus;
  error: string | null;
  durationMs: number;
};
