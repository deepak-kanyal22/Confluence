import { describe, expect, it } from "vitest";
import { previewGraph } from "@/lib/workflows/preview";

describe("previewGraph", () => {
  it("returns an empty preview for malformed input", () => {
    expect(previewGraph(null)).toEqual({ nodes: [], edges: [] });
    expect(previewGraph({ nodes: "nope" })).toEqual({ nodes: [], edges: [] });
  });

  it("keeps known node types with finite positions", () => {
    const preview = previewGraph({
      nodes: [
        { id: "a", type: "input", position: { x: 12, y: 30 } },
        { id: "b", type: "template", position: { x: "bad", y: 4 } },
        { id: "c", type: "unknown", position: { x: 0, y: 0 } },
        { id: 42, type: "llm" },
      ],
    });
    expect(preview.nodes).toEqual([
      { id: "a", type: "input", x: 12, y: 30 },
      { id: "b", type: "template", x: 0, y: 4 },
    ]);
  });

  it("drops edges whose endpoints are not in the preview", () => {
    const preview = previewGraph({
      nodes: [
        { id: "a", type: "input", position: { x: 0, y: 0 } },
        { id: "b", type: "response", position: { x: 10, y: 0 } },
      ],
      edges: [
        { source: "a", target: "b" },
        { source: "a", target: "missing" },
        { source: 1, target: "b" },
        null,
      ],
    });
    expect(preview.edges).toEqual([{ source: "a", target: "b" }]);
  });

  it("caps the number of preview nodes", () => {
    const nodes = Array.from({ length: 60 }, (_, index) => ({
      id: `n${index}`,
      type: "template",
      position: { x: index, y: index },
    }));
    expect(previewGraph({ nodes }).nodes).toHaveLength(40);
  });
});
