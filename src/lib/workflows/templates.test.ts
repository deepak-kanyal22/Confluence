import { describe, expect, it } from "vitest";
import { validateGraph } from "@/lib/graph/analysis";
import { cloneGraph, findTemplate, seedGraph, TEMPLATES } from "@/lib/workflows/templates";

describe("starter graphs", () => {
  it("gives every new workflow a valid, runnable seed", () => {
    const graph = seedGraph();
    expect(validateGraph(graph)).toEqual([]);
    expect(graph.nodes.map((node) => node.type)).toEqual(["input", "response"]);
    expect(graph.edges).toHaveLength(1);
  });

  it("ships templates whose edges satisfy the graph rules", () => {
    for (const template of TEMPLATES) {
      expect(validateGraph(template.graph), template.id).toEqual([]);
    }
  });

  it("marks a template as AI-required exactly when it contains an LLM node", () => {
    for (const template of TEMPLATES) {
      const hasLlm = template.graph.nodes.some((node) => node.type === "llm");
      expect(template.requiresAi, template.id).toBe(hasLlm);
    }
  });

  it("lays templates out in increasing columns", () => {
    for (const template of TEMPLATES) {
      const byId = new Map(
        template.graph.nodes.map((node) => [node.id, node.position.x]),
      );
      for (const edge of template.graph.edges) {
        expect(byId.get(edge.target), `${template.id}:${edge.id}`).toBeGreaterThan(
          byId.get(edge.source) as number,
        );
      }
    }
  });

  it("finds templates by id", () => {
    expect(findTemplate("image-crop")?.name).toBe("Image crop studio");
    expect(findTemplate("missing")).toBeUndefined();
  });
});

describe("cloneGraph", () => {
  it("remaps node ids and edge endpoints while keeping the shape", () => {
    const source = seedGraph();
    const clone = cloneGraph(source);
    const sourceIds = new Set(source.nodes.map((node) => node.id));
    const cloneIds = new Set(clone.nodes.map((node) => node.id));

    expect(clone.nodes).toHaveLength(source.nodes.length);
    expect(clone.edges).toHaveLength(source.edges.length);
    for (const id of cloneIds) {
      expect(sourceIds.has(id)).toBe(false);
    }
    const cloneNodes = new Set(clone.nodes.map((node) => node.id));
    for (const edge of clone.edges) {
      expect(cloneNodes.has(edge.source)).toBe(true);
      expect(cloneNodes.has(edge.target)).toBe(true);
    }
    expect(validateGraph(clone)).toEqual([]);
  });

  it("deep-clones node data and positions", () => {
    const source = seedGraph();
    const clone = cloneGraph(source);
    const original = source.nodes.find((node) => node.type === "input");
    const copy = clone.nodes.find((node) => node.type === "input");

    expect(copy?.data).not.toBe(original?.data);
    expect(copy?.data.fields).not.toBe(original?.data.fields);
    expect(copy?.position).not.toBe(original?.position);
    expect(copy?.data).toEqual(original?.data);
    expect(copy?.position).toEqual(original?.position);
  });

  it("produces a different id on every call", () => {
    const source = seedGraph();
    const first = cloneGraph(source);
    const second = cloneGraph(source);
    expect(first.nodes[0].id).not.toBe(second.nodes[0].id);
  });
});
