import type { GraphNode, NodeStatus, RunStatus } from "@/lib/domain";
import type {
  Emit,
  ExecuteOptions,
  ExecuteResult,
  NodeInputs,
  NodeExecutor,
} from "@/lib/engine/types";

const DEFAULT_CONCURRENCY = 6;
const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_ERROR_LENGTH = 800;

type Outcome = {
  status: NodeStatus;
  output: Record<string, unknown> | null;
  error: string | null;
};

function safeEmit(emit: Emit | undefined, event: Parameters<Emit>[0]) {
  if (!emit) return;
  try {
    emit(event);
  } catch {
    // Observability must never influence execution.
  }
}

function abortReason(signal: AbortSignal): string {
  const reason: unknown = signal.reason;
  if (reason instanceof Error && reason.message) return reason.message;
  if (typeof reason === "string" && reason) return reason;
  return "Aborted";
}

/** Reject as soon as the signal aborts, even if an executor ignores it. */
function abortGuard(signal: AbortSignal): {
  promise: Promise<never>;
  dispose: () => void;
} {
  let listener: (() => void) | undefined;
  const promise = new Promise<never>((_, reject) => {
    if (signal.aborted) {
      reject(new DOMException(abortReason(signal), "AbortError"));
      return;
    }
    listener = () => reject(new DOMException(abortReason(signal), "AbortError"));
    signal.addEventListener("abort", listener, { once: true });
  });
  return {
    promise,
    dispose: () => {
      if (listener) signal.removeEventListener("abort", listener);
    },
  };
}

function createLimiter(max: number) {
  let active = 0;
  const waiting: Array<() => void> = [];
  return async function limit<T>(work: () => Promise<T>): Promise<T> {
    if (active >= max) {
      await new Promise<void>((resolve) => waiting.push(resolve));
    }
    active += 1;
    try {
      return await work();
    } finally {
      active -= 1;
      waiting.shift()?.();
    }
  };
}

function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === "AbortError") {
    return error.message || "Aborted";
  }
  if (error instanceof Error) {
    return (error.message || error.name).slice(0, MAX_ERROR_LENGTH);
  }
  return String(error).slice(0, MAX_ERROR_LENGTH);
}

function labelOf(node: GraphNode): string {
  const label = node.data?.label;
  if (typeof label === "string" && label.trim()) return label.trim();
  return node.type;
}

/**
 * Execute a subgraph. Every node starts as soon as its own upstreams finish —
 * there are no artificial level barriers — and the returned promise settles
 * only after every node reaches a terminal state.
 */
export async function executeGraph(
  options: ExecuteOptions,
): Promise<ExecuteResult> {
  const {
    runId,
    userId,
    aiDefaults,
    nodes,
    edges,
    executors,
    recorder,
    emit,
    seedInputs = {},
    concurrency = DEFAULT_CONCURRENCY,
    nodeTimeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  const runStartedAt = Date.now();
  const controller = options.signal;
  const limit = createLimiter(Math.max(1, concurrency));

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, typeof edges>();
  for (const node of nodes) incoming.set(node.id, []);
  for (const edge of edges) {
    if (byId.has(edge.source) && byId.has(edge.target)) {
      incoming.get(edge.target)?.push(edge);
    }
  }

  const pending = new Map<string, Promise<Outcome>>();

  /** Record a node that never got to execute (skipped or cancelled). */
  const recordTerminal = async (
    node: GraphNode,
    inputs: NodeInputs,
    status: NodeStatus,
    error: string | null,
  ): Promise<Outcome> => {
    const now = new Date();
    const nodeRunId = await recorder.startNode({
      nodeId: node.id,
      nodeType: node.type,
      nodeLabel: labelOf(node),
      inputs,
      startedAt: now,
    });
    await recorder.finishNode(nodeRunId, {
      status,
      output: null,
      error,
      durationMs: 0,
      finishedAt: now,
    });
    safeEmit(emit, {
      type: "node:finish",
      runId,
      nodeId: node.id,
      nodeType: node.type,
      nodeLabel: labelOf(node),
      status,
      output: null,
      error,
      durationMs: 0,
      startedAt: now.toISOString(),
      finishedAt: now.toISOString(),
    });
    return { status, output: null, error };
  };

  const runNode = async (node: GraphNode): Promise<Outcome> => {
    const inbound = incoming.get(node.id) ?? [];
    const upstreamIds = [...new Set(inbound.map((edge) => edge.source))];

    // 1. Wait for every upstream. Failures propagate as skips, never hangs.
    const upstream = await Promise.all(
      upstreamIds.map(async (id) => ({
        id,
        outcome: await (pending.get(id) ??
          Promise.resolve<Outcome>({
            status: "SKIPPED",
            output: null,
            error: null,
          })),
      })),
    );

    if (controller?.aborted) {
      return recordTerminal(node, seedInputs[node.id] ?? {}, "CANCELLED", "Run cancelled");
    }

    const blocked = upstream.find(({ outcome }) => outcome.status !== "SUCCESS");
    if (blocked) {
      return recordTerminal(
        node,
        seedInputs[node.id] ?? {},
        "SKIPPED",
        blocked.outcome.status === "CANCELLED"
          ? "Upstream node was cancelled"
          : `Upstream node failed (${blocked.id})`,
      );
    }

    // 2. Resolve inputs: handle -> ordered values from upstream outputs.
    const inputs: NodeInputs = {};
    for (const [handle, values] of Object.entries(seedInputs[node.id] ?? {})) {
      inputs[handle] = [...values];
    }
    for (const edge of inbound) {
      const sourceOutput = upstream.find(({ id }) => id === edge.source)?.outcome
        .output;
      (inputs[edge.targetHandle] ??= []).push(
        sourceOutput?.[edge.sourceHandle],
      );
    }

    const executor: NodeExecutor | undefined = executors[node.type];
    if (!executor) {
      return recordTerminal(
        node,
        inputs,
        "FAILED",
        `No executor registered for "${node.type}"`,
      );
    }

    // 3. Mark RUNNING and stream the start so the canvas can light the node.
    const startedAt = new Date();
    const nodeRunId = await recorder.startNode({
      nodeId: node.id,
      nodeType: node.type,
      nodeLabel: labelOf(node),
      inputs,
      startedAt,
    });
    safeEmit(emit, {
      type: "node:start",
      runId,
      nodeId: node.id,
      nodeType: node.type,
      nodeLabel: labelOf(node),
      inputs,
      startedAt: startedAt.toISOString(),
    });

    // 4. Execute with a timeout, bounded by the concurrency limit.
    const timeout = AbortSignal.timeout(nodeTimeoutMs);
    const combined = controller
      ? AbortSignal.any([controller, timeout])
      : timeout;

    const complete = async (
      status: NodeStatus,
      output: Record<string, unknown> | null,
      error: string | null,
    ): Promise<Outcome> => {
      const finishedAt = new Date();
      const durationMs = Math.max(0, finishedAt.getTime() - startedAt.getTime());
      await recorder.finishNode(nodeRunId, {
        status,
        output,
        error,
        durationMs,
        finishedAt,
      });
      safeEmit(emit, {
        type: "node:finish",
        runId,
        nodeId: node.id,
        nodeType: node.type,
        nodeLabel: labelOf(node),
        status,
        output,
        error,
        durationMs,
        startedAt: startedAt.toISOString(),
        finishedAt: finishedAt.toISOString(),
      });
      return { status, output, error };
    };

    try {
      const raw = await limit(async () => {
        const guard = abortGuard(combined);
        try {
          return await Promise.race([
            executor({ node, inputs, signal: combined, userId, aiDefaults }),
            guard.promise,
          ]);
        } finally {
          guard.dispose();
        }
      });

      const output =
        raw && typeof raw === "object" && !Array.isArray(raw)
          ? (raw as Record<string, unknown>)
          : { value: raw };
      return complete("SUCCESS", output, null);
    } catch (error) {
      const cancelled = Boolean(controller?.aborted);
      if (cancelled) return complete("CANCELLED", null, "Run cancelled");

      const timedOut = timeout.aborted;
      return complete(
        "FAILED",
        null,
        timedOut
          ? `Timed out after ${Math.round(nodeTimeoutMs / 1000)}s`
          : describeError(error),
      );
    }
  };

  // 5. Kick off every node; the promise graph imposes the actual ordering.
  for (const node of nodes) pending.set(node.id, runNode(node));
  const results = await Promise.all([...pending.values()]);

  // 6. Roll up the run status.
  const cancelled = Boolean(controller?.aborted);
  const total = results.length;
  const succeeded = results.filter((r) => r.status === "SUCCESS").length;
  const failed = results.filter((r) => r.status === "FAILED").length;
  const skipped = results.filter((r) => r.status === "SKIPPED").length;

  let status: RunStatus;
  if (cancelled) status = "CANCELLED";
  else if (succeeded === total) status = "SUCCESS";
  else if (succeeded > 0) status = "PARTIAL";
  else status = "FAILED";

  const firstFailure =
    results.find((r) => r.status === "FAILED" && r.error)?.error ??
    results.find((r) => r.status === "SKIPPED" && r.error)?.error ??
    null;

  const error =
    status === "SUCCESS"
      ? null
      : cancelled
        ? "Run cancelled"
        : failed === 0 && skipped > 0
          ? "No node in the run could execute"
          : firstFailure;

  const durationMs = Date.now() - runStartedAt;
  await recorder.updateRun({ status, error, durationMs });

  safeEmit(emit, {
    type: "run:update",
    runId,
    status,
    error,
    durationMs,
  });

  return { status, error, durationMs };
}
