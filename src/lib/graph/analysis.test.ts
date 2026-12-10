import { describe, expect, it } from "vitest";
import type { Graph, GraphEdge, GraphNode } from "@/lib/domain";
import {
  checkConnection,
  depthFor,
  findCycle,
  validateGraph,
  wouldCreateCycle,
} from "@/lib/graph/analysis";
import { layoutGraph } from "@/lib/graph/layout";

const node = (
  id: string,
  type: GraphNode["type"],
  data: Record<string, unknown> = {},
): GraphNode => ({
  id,
  type,
  position: { x: 0, y: 0 },
  data,
});

const edge = (
  source: string,
  sourceHandle: string,
  target: string,
  targetHandle: string,
): GraphEdge => ({
  id: `${source}-${target}`,
  source,
  sourceHandle,
  target,
  targetHandle,
});

const inputNode = (): GraphNode =>
  node("input", "input", {
    fields: [
      { id: "f1", key: "text_1", label: "Topic", type: "text", value: "x" },
    ],
  });

describe("cycle detection", () => {
  it("accepts a DAG", () => {
    const nodes = [inputNode(), node("a", "template"), node("out", "response")];
    const edges = [
      edge("input", "f1", "a", "text"),
      edge("a", "text", "out", "result"),
    ];
    expect(findCycle(nodes, edges)).toEqual([]);
    expect(wouldCreateCycle(edges, "out", "input")).toBe(true); // closes the loop
  });

  it("flags a cycle", () => {
    const nodes = [node("a", "template"), node("b", "template")];
    const edges = [
      edge("a", "text", "b", "x"),
      edge("b", "text", "a", "y"),
    ];
    expect(findCycle(nodes, edges).sort()).toEqual(["a", "b"]);
    expect(wouldCreateCycle([edges[0]], "b", "a")).toBe(true);
  });

  it("rejects self loops", () => {
    expect(wouldCreateCycle([], "a", "a")).toBe(true);
  });
});

describe("connection rules", () => {
  const graph: Graph = {
    version: 1,
    nodes: [
      inputNode(),
      node("llm", "llm"),
      node("crop", "crop"),
      node("out", "response"),
    ],
    edges: [],
  };

  it("allows compatible ports", () => {
    expect(
      checkConnection(graph, {
        source: "input",
        sourceHandle: "f1",
        target: "llm",
        targetHandle: "prompt",
      }),
    ).toEqual({ ok: true });
  });

  it("rejects text into an image port", () => {
    const result = checkConnection(graph, {
      source: "input",
      sourceHandle: "f1",
      target: "crop",
      targetHandle: "image",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects duplicate edges", () => {
    const result = checkConnection(
      { ...graph, edges: [edge("input", "f1", "llm", "prompt")] },
      {
        source: "input",
        sourceHandle: "f1",
        target: "llm",
        targetHandle: "prompt",
      },
    );
    expect(result.ok).toBe(false);
  });

  it("rejects connections that close a loop", () => {
    const withEdge = {
      ...graph,
      edges: [edge("llm", "response", "out", "result")],
    };
    // out -> ... -> llm would loop back
    const result = checkConnection(
      { ...withEdge, edges: [...withEdge.edges, edge("out", "result", "llm", "system")] },
      {
        source: "llm",
        sourceHandle: "response",
        target: "out",
        targetHandle: "result",
      },
    );
    expect(result.ok).toBe(false);
  });
});

describe("graph validation", () => {
  it("requires one inputs and one response node", () => {
    const issues = validateGraph({
      version: 1,
      nodes: [node("llm", "llm")],
      edges: [],
    });
    expect(issues.some((issue) => /Inputs node/.test(issue.message))).toBe(true);
    expect(issues.some((issue) => /Response node/.test(issue.message))).toBe(
      true,
    );
  });

  it("passes a minimal valid workflow", () => {
    const issues = validateGraph({
      version: 1,
      nodes: [inputNode(), node("out", "response")],
      edges: [edge("input", "f1", "out", "result")],
    });
    expect(issues).toEqual([]);
  });

  it("reports edges pointing at missing handles", () => {
    const issues = validateGraph({
      version: 1,
      nodes: [inputNode(), node("out", "response")],
      edges: [edge("input", "nope", "out", "result")],
    });
    expect(issues.some((issue) => /Missing output/.test(issue.message))).toBe(
      true,
    );
  });
});

describe("depth and layout", () => {
  const nodes = [
    inputNode(),
    node("a", "template"),
    node("b", "template"),
    node("out", "response"),
  ];
  const edges = [
    edge("input", "f1", "a", "text"),
    edge("a", "text", "b", "text"),
    edge("b", "text", "out", "result"),
  ];

  it("computes longest-path depths", () => {
    const depths = depthFor(nodes, edges);
    expect(depths.get("input")).toBe(0);
    expect(depths.get("a")).toBe(1);
    expect(depths.get("b")).toBe(2);
    expect(depths.get("out")).toBe(3);
  });

  it("lays nodes out in columns by depth", () => {
    const laid = layoutGraph({ version: 1, nodes, edges });
    const x = Object.fromEntries(
      laid.nodes.map((item) => [item.id, item.position.x]),
    );
    expect(x.input).toBeLessThan(x.a);
    expect(x.a).toBeLessThan(x.b);
    expect(x.b).toBeLessThan(x.out);
  });

  it("is deterministic", () => {
    const first = layoutGraph({ version: 1, nodes, edges });
    const second = layoutGraph({ version: 1, nodes, edges });
    expect(second.nodes).toEqual(first.nodes);
  });
});
