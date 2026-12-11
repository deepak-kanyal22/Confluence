import { describe, expect, it } from "vitest";
import type { GraphEdge, GraphNode } from "@/lib/domain";
import { executeGraph } from "@/lib/engine/execute";
import type {
  EngineEvent,
  ExecutorMap,
  NodeInputs,
  RunRecorder,
} from "@/lib/engine/types";

const node = (id: string, type: GraphNode["type"] = "template"): GraphNode => ({
  id,
  type,
  position: { x: 0, y: 0 },
  data: {},
});

const edge = (
  source: string,
  sourceHandle: string,
  target: string,
  targetHandle: string,
): GraphEdge => ({
  id: `${source}:${target}:${targetHandle}`,
  source,
  sourceHandle,
  target,
  targetHandle,
});

type NodeRow = {
  id: string;
  nodeId: string;
  status: string;
  output: Record<string, unknown> | null;
  error: string | null;
  inputs: NodeInputs;
};

class MemoryRecorder implements RunRecorder {
  nodes: NodeRow[] = [];
  run: { status: string; error?: string | null } | null = null;
  private seq = 0;

  async startNode(record: {
    nodeId: string;
    inputs: NodeInputs;
  }): Promise<string> {
    const id = `nr_${this.seq++}`;
    this.nodes.push({
      id,
      nodeId: record.nodeId,
      status: "RUNNING",
      output: null,
      error: null,
      inputs: record.inputs,
    });
    return id;
  }

  async finishNode(
    id: string,
    patch: {
      status: string;
      output?: Record<string, unknown> | null;
      error?: string | null;
    },
  ): Promise<void> {
    const row = this.nodes.find((item) => item.id === id);
    if (!row) throw new Error(`unknown node run ${id}`);
    row.status = patch.status;
    row.output = patch.output ?? null;
    row.error = patch.error ?? null;
  }

  async updateRun(patch: { status: string; error?: string | null }) {
    this.run = patch;
  }

  row(nodeId: string) {
    return this.nodes.find((item) => item.nodeId === nodeId);
  }
}

const baseExecutors = (overrides: ExecutorMap = {}): ExecutorMap => ({
  input: async () => ({ f1: "hello" }),
  template: async ({ inputs, node }) => ({
    text: `${node.id}:${String(inputs.text?.[0] ?? "")}`,
  }),
  response: async ({ inputs }) => ({ result: inputs.result?.[0] ?? null }),
  ...overrides,
});

describe("executeGraph", () => {
  it("wires outputs into downstream inputs", async () => {
    const recorder = new MemoryRecorder();
    const nodes = [
      node("in", "input"),
      node("tpl"),
      node("out", "response"),
    ];
    const edges = [
      edge("in", "f1", "tpl", "text"),
      edge("tpl", "text", "out", "result"),
    ];

    const result = await executeGraph({
      runId: "run_1",
      userId: "user_1",
      nodes,
      edges,
      executors: baseExecutors({
        template: async ({ inputs }) => ({
          text: String(inputs.text?.[0]).toUpperCase(),
        }),
      }),
      recorder,
    });

    expect(result.status).toBe("SUCCESS");
    expect(recorder.row("out")?.output).toEqual({ result: "HELLO" });
    expect(recorder.row("out")?.status).toBe("SUCCESS");
    expect(recorder.nodes).toHaveLength(3);
    expect(recorder.run?.status).toBe("SUCCESS");
  });

  it("starts independent branches in parallel", async () => {
    let started = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const parallel = async ({ node: current }: { node: GraphNode }) => {
      started += 1;
      if (started === 2) release();
      await gate;
      return { text: current.id };
    };

    const result = await executeGraph({
      runId: "run_parallel",
      userId: "user_1",
      nodes: [node("in", "input"), node("a"), node("b"), node("out", "response")],
      edges: [
        edge("in", "f1", "a", "text"),
        edge("in", "f1", "b", "text"),
        edge("a", "text", "out", "result"),
      ],
      executors: baseExecutors({ template: parallel }),
      recorder: new MemoryRecorder(),
      nodeTimeoutMs: 2_000,
    });

    expect(started).toBe(2); // both independent branches started before either finished
    expect(result.status).toBe("SUCCESS");
  });

  it("skips descendants when an upstream fails", async () => {
    const recorder = new MemoryRecorder();
    const result = await executeGraph({
      runId: "run_fail",
      userId: "user_1",
      nodes: [node("in", "input"), node("a"), node("b"), node("out", "response")],
      edges: [
        edge("in", "f1", "a", "text"),
        edge("in", "f1", "b", "text"),
        edge("a", "text", "out", "result"),
      ],
      executors: baseExecutors({
        template: async ({ node: current }) => {
          if (current.id === "a") throw new Error("boom");
          return { text: "fine" };
        },
      }),
      recorder,
    });

    expect(result.status).toBe("PARTIAL");
    expect(recorder.row("a")?.status).toBe("FAILED");
    expect(recorder.row("a")?.error).toBe("boom");
    expect(recorder.row("b")?.status).toBe("SUCCESS");
    expect(recorder.row("out")?.status).toBe("SKIPPED");
  });

  it("fails the whole run when nothing succeeds", async () => {
    const result = await executeGraph({
      runId: "run_all_fail",
      userId: "user_1",
      nodes: [node("a")],
      edges: [],
      executors: baseExecutors({
        template: async () => {
          throw new Error("nope");
        },
      }),
      recorder: new MemoryRecorder(),
    });
    expect(result.status).toBe("FAILED");
    expect(result.error).toBe("nope");
  });

  it("enforces the per-node timeout", async () => {
    const recorder = new MemoryRecorder();
    const result = await executeGraph({
      runId: "run_timeout",
      userId: "user_1",
      nodes: [node("in", "input"), node("slow")],
      edges: [edge("in", "f1", "slow", "text")],
      executors: baseExecutors({
        template: () => new Promise(() => {}),
      }),
      recorder,
      nodeTimeoutMs: 40,
    });

    expect(result.status).toBe("PARTIAL");
    expect(recorder.row("slow")?.status).toBe("FAILED");
    expect(recorder.row("slow")?.error).toMatch(/Timed out/);
  });

  it("cancels pending and running nodes", async () => {
    const controller = new AbortController();
    const recorder = new MemoryRecorder();
    let markStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });

    const runPromise = executeGraph({
      runId: "run_cancel",
      userId: "user_1",
      nodes: [node("in", "input"), node("a"), node("b")],
      edges: [edge("in", "f1", "a", "text"), edge("a", "text", "b", "text")],
      executors: baseExecutors({
        template: ({ signal }) => {
          markStarted();
          return new Promise((_, reject) => {
            signal.addEventListener("abort", () =>
              reject(new DOMException("cancelled", "AbortError")),
            );
          });
        },
      }),
      recorder,
      signal: controller.signal,
    });

    await started;
    controller.abort();
    const result = await runPromise;

    expect(result.status).toBe("CANCELLED");
    expect(recorder.row("a")?.status).toBe("CANCELLED");
    expect(recorder.row("b")?.status).toBe("CANCELLED");
  });

  it("injects seed inputs from outside the subgraph", async () => {
    const recorder = new MemoryRecorder();
    await executeGraph({
      runId: "run_seed",
      userId: "user_1",
      nodes: [node("a")],
      edges: [],
      executors: baseExecutors(),
      recorder,
      seedInputs: { a: { text: ["seeded"] } },
    });
    expect(recorder.row("a")?.output).toEqual({ text: "a:seeded" });
  });

  it("respects the concurrency limit", async () => {
    let active = 0;
    let maxActive = 0;
    const result = await executeGraph({
      runId: "run_limit",
      userId: "user_1",
      nodes: [node("in", "input"), node("a"), node("b"), node("c")],
      edges: [
        edge("in", "f1", "a", "text"),
        edge("in", "f1", "b", "text"),
        edge("in", "f1", "c", "text"),
      ],
      executors: baseExecutors({
        template: async () => {
          active += 1;
          maxActive = Math.max(maxActive, active);
          await new Promise((resolve) => setTimeout(resolve, 15));
          active -= 1;
          return { text: "ok" };
        },
      }),
      recorder: new MemoryRecorder(),
      concurrency: 1,
    });

    expect(result.status).toBe("SUCCESS");
    expect(maxActive).toBe(1);
  });

  it("emits lifecycle events in order", async () => {
    const events: EngineEvent[] = [];
    const result = await executeGraph({
      runId: "run_events",
      userId: "user_1",
      nodes: [node("in", "input"), node("a"), node("out", "response")],
      edges: [
        edge("in", "f1", "a", "text"),
        edge("a", "text", "out", "result"),
      ],
      executors: baseExecutors(),
      recorder: new MemoryRecorder(),
      emit: (event) => events.push(event),
    });

    expect(result.status).toBe("SUCCESS");
    const nodeEvents = events
      .filter((event) => event.type === "node:start" || event.type === "node:finish")
      .map((event) =>
        event.type === "node:start" ? `start:${event.nodeId}` : `finish:${event.nodeId}`,
      );
    expect(nodeEvents).toEqual([
      "start:in",
      "finish:in",
      "start:a",
      "finish:a",
      "start:out",
      "finish:out",
    ]);
    expect(events.at(-1)?.type).toBe("run:update");
  });
});
