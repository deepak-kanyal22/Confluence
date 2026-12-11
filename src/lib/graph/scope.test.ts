import { describe, expect, it } from "vitest";
import type { Graph } from "@/lib/domain";
import { downstreamOf, resolveScope } from "@/lib/graph/scope";
import { serialiseGraph } from "@/lib/graph/layout";

const graph: Graph = {
  version: 1,
  nodes: [
    { id: "input", type: "input", position: { x: 0, y: 0 }, data: {} },
    { id: "a", type: "llm", position: { x: 1, y: 0 }, data: {} },
    { id: "b", type: "crop", position: { x: 1, y: 1 }, data: {} },
    { id: "out", type: "response", position: { x: 2, y: 0 }, data: {} },
  ],
  edges: [
    { id: "e1", source: "input", sourceHandle: "f1", target: "a", targetHandle: "prompt" },
    { id: "e2", source: "a", sourceHandle: "response", target: "out", targetHandle: "result" },
    { id: "e3", source: "b", sourceHandle: "image", target: "out", targetHandle: "result" },
  ],
};

describe("resolveScope", () => {
  it("runs everything for FULL", () => {
    const resolved = resolveScope(graph, "FULL");
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;
    expect(resolved.scope.nodes).toHaveLength(4);
    expect(resolved.scope.edges).toHaveLength(3);
    expect(resolved.scope.boundary).toEqual([]);
  });

  it("keeps only selected nodes and reports boundary edges", () => {
    const resolved = resolveScope(graph, "SINGLE", ["a"]);
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;
    expect(resolved.scope.nodes.map((n) => n.id)).toEqual(["a"]);
    expect(resolved.scope.edges).toEqual([]);
    expect(resolved.scope.boundary).toEqual([
      { target: "a", targetHandle: "prompt", source: "input", sourceHandle: "f1" },
    ]);
  });

  it("rejects an empty selection", () => {
    const resolved = resolveScope(graph, "PARTIAL", []);
    expect(resolved.ok).toBe(false);
  });

  it("rejects unknown ids without throwing", () => {
    const resolved = resolveScope(graph, "SINGLE", ["ghost"]);
    expect(resolved.ok).toBe(false);
  });

  it("computes downstream reachability", () => {
    expect([...downstreamOf(graph.edges, "input")].sort()).toEqual([
      "a",
      "out",
    ]);
  });
});

describe("serialiseGraph", () => {
  it("drops unknown node types and dangling edges", () => {
    const result = serialiseGraph(
      [
        { id: "a", type: "llm", position: { x: 0, y: 0 }, data: {} },
        { id: "weird", type: "unknown", position: { x: 0, y: 0 } },
      ],
      [
        { id: "e1", source: "a", target: "weird", sourceHandle: "response", targetHandle: "x" },
        { id: "e2", source: "a", target: "a", sourceHandle: "response", targetHandle: "prompt" },
      ],
      (type) => type === "llm",
    );
    expect(result.nodes.map((n) => n.id)).toEqual(["a"]);
    expect(result.edges.map((e) => e.id)).toEqual(["e2"]);
  });

  it("drops edges with null handles", () => {
    const result = serialiseGraph(
      [{ id: "a", type: "llm", position: { x: 0, y: 0 } }],
      [
        { id: "e", source: "a", target: "a", sourceHandle: null, targetHandle: null },
      ],
    );
    expect(result.edges).toEqual([]);
  });
});
