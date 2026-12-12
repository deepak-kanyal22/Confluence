import { describe, expect, it } from "vitest";
import type { Graph } from "@/lib/domain";
import { layoutGraph, serialiseGraph } from "@/lib/graph/layout";

function graph(): Graph {
  return {
    version: 1,
    nodes: [
      {
        id: "input",
        type: "input",
        position: { x: 600, y: 200 },
        data: { fields: [] },
      },
      {
        id: "template",
        type: "template",
        position: { x: 10, y: 900 },
        data: { template: "{{text}}" },
      },
      {
        id: "response",
        type: "response",
        position: { x: 40, y: 20 },
        data: {},
      },
    ],
    edges: [
      {
        id: "e1",
        source: "input",
        sourceHandle: "f1",
        target: "template",
        targetHandle: "text",
      },
      {
        id: "e2",
        source: "template",
        sourceHandle: "text",
        target: "response",
        targetHandle: "result",
      },
    ],
  };
}

describe("layoutGraph", () => {
  it("places nodes in depth columns and preserves data", () => {
    const laid = layoutGraph(graph());
    const byId = new Map(laid.nodes.map((node) => [node.id, node]));
    expect(byId.get("input")?.position.x).toBe(40);
    expect(byId.get("template")?.position.x).toBe(400);
    expect(byId.get("response")?.position.x).toBe(760);
    expect(laid.edges).toEqual(graph().edges);
    expect(byId.get("template")?.data).toEqual({ template: "{{text}}" });
  });

  it("is deterministic for the same input", () => {
    expect(layoutGraph(graph())).toEqual(layoutGraph(graph()));
  });
});

describe("serialiseGraph", () => {
  it("drops unknown node types and dangling edges", () => {
    const serialised = serialiseGraph(
      [
        {
          id: "a",
          type: "template",
          position: { x: 0, y: 0 },
          data: { template: "hi" },
        },
        { id: "b", type: "mystery", position: { x: 1, y: 1 } },
      ],
      [
        {
          id: "e1",
          source: "a",
          target: "b",
          sourceHandle: "text",
          targetHandle: "text",
        },
        {
          id: "e2",
          source: "a",
          target: "a",
          sourceHandle: "text",
          targetHandle: "text",
        },
      ],
      (type) => type === "template",
    );

    expect(serialised.nodes).toHaveLength(1);
    expect(serialised.nodes[0].id).toBe("a");
    expect(serialised.edges).toEqual([
      {
        id: "e2",
        source: "a",
        target: "a",
        sourceHandle: "text",
        targetHandle: "text",
      },
    ]);
  });

  it("defaults non-finite positions and missing data", () => {
    const serialised = serialiseGraph(
      [
        {
          id: "a",
          type: "template",
          position: { x: Number.NaN, y: Number.POSITIVE_INFINITY },
        },
      ],
      [],
    );
    expect(serialised.nodes[0].position).toEqual({ x: 0, y: 0 });
    expect(serialised.nodes[0].data).toEqual({});
  });

  it("requires both handle ids on an edge", () => {
    const serialised = serialiseGraph(
      [
        { id: "a", type: "template", position: { x: 0, y: 0 } },
        { id: "b", type: "response", position: { x: 1, y: 0 } },
      ],
      [
        { id: "e1", source: "a", target: "b", sourceHandle: "text" },
        { id: "e2", source: "a", target: "b", targetHandle: "result" },
      ],
    );
    expect(serialised.edges).toEqual([]);
  });
});
