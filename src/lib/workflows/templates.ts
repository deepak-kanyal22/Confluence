import type { Graph, GraphEdge, GraphNode, InputField } from "@/lib/domain";
import { layoutGraph } from "@/lib/graph/layout";

const field = (
  id: string,
  key: string,
  label: string,
  type: "text" | "image",
  value = "",
): InputField => ({ id, key, label, type, value });

const edge = (
  id: string,
  source: string,
  sourceHandle: string,
  target: string,
  targetHandle: string,
): GraphEdge => ({ id, source, sourceHandle, target, targetHandle });

const node = (
  id: string,
  type: GraphNode["type"],
  x: number,
  y: number,
  data: Record<string, unknown>,
): GraphNode => ({ id, type, position: { x, y }, data });

/** The graph every new workflow starts from: a runnable input → response pair. */
export function seedGraph(): Graph {
  return {
    version: 1,
    nodes: [
      node("inputs", "input", 80, 220, {
        fields: [
          field(
            "seed_text",
            "text_1",
            "Prompt",
            "text",
            "Explain what a visual workflow builder is in one sentence.",
          ),
        ],
      }),
      node("response", "response", 680, 240, {}),
    ],
    edges: [edge("e_seed", "inputs", "seed_text", "response", "result")],
  };
}

export type WorkflowTemplate = {
  id: string;
  name: string;
  description: string;
  requiresAi: boolean;
  graph: Graph;
};

const productImage =
  "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1200&q=80";

/**
 * Starter graphs. Each is a real, runnable workflow — no placeholder nodes —
 * and is laid out on creation so the canvas opens tidy.
 */
export const TEMPLATES: WorkflowTemplate[] = [
  {
    id: "image-crop",
    name: "Image crop studio",
    description:
      "Crop a product photo to a square detail shot. Runs fully offline with local image processing.",
    requiresAi: false,
    graph: layoutGraph({
      version: 1,
      nodes: [
        node("inputs", "input", 0, 0, {
          fields: [
            field("img_field", "image_1", "Photo", "image", productImage),
          ],
        }),
        node("crop", "crop", 0, 0, {
          x: 15,
          y: 15,
          width: 70,
          height: 70,
          imageUrl: "",
        }),
        node("response", "response", 0, 0, {}),
      ],
      edges: [
        edge("e1", "inputs", "img_field", "crop", "image"),
        edge("e2", "crop", "image", "response", "result"),
      ],
    }),
  },
  {
    id: "prompt-chain",
    name: "Prompt chain",
    description:
      "Turn a rough idea into a polished tagline through a template and a language model. Requires an AI provider.",
    requiresAi: true,
    graph: layoutGraph({
      version: 1,
      nodes: [
        node("inputs", "input", 0, 0, {
          fields: [
            field(
              "idea",
              "text_1",
              "Product idea",
              "text",
              "A refillable stainless-steel water bottle that keeps drinks cold for 24 hours.",
            ),
          ],
        }),
        node("template", "template", 0, 0, {
          template:
            "Write one memorable tagline (max 8 words) for this product:\n\n{{idea}}",
        }),
        node("llm", "llm", 0, 0, {
          provider: "auto",
          model: "",
          prompt: "",
          systemPrompt:
            "You are a concise brand copywriter. Reply with the tagline only.",
          temperature: 0.8,
          maxTokens: 120,
          images: [],
        }),
        node("response", "response", 0, 0, {}),
      ],
      edges: [
        edge("e1", "inputs", "idea", "template", "idea"),
        edge("e2", "template", "text", "llm", "prompt"),
        edge("e3", "llm", "response", "response", "result"),
      ],
    }),
  },
  {
    id: "product-post",
    name: "Product post generator",
    description:
      "Crop two regions of a product photo, then ask a vision model to write a post using both crops. Requires an AI provider.",
    requiresAi: true,
    graph: layoutGraph({
      version: 1,
      nodes: [
        node("inputs", "input", 0, 0, {
          fields: [
            field(
              "brief",
              "text_1",
              "Brief",
              "text",
              "Wireless over-ear headphones with 30-hour battery and active noise cancellation.",
            ),
            field("photo", "image_1", "Product photo", "image", productImage),
          ],
        }),
        node("crop-wide", "crop", 0, 0, {
          x: 0,
          y: 25,
          width: 100,
          height: 50,
          imageUrl: "",
        }),
        node("crop-detail", "crop", 0, 0, {
          x: 25,
          y: 25,
          width: 50,
          height: 50,
          imageUrl: "",
        }),
        node("llm", "llm", 0, 0, {
          provider: "auto",
          model: "",
          prompt: "",
          systemPrompt:
            "You are a social media copywriter. Write a short product post (max 80 words) using the brief and the attached photos.",
          temperature: 0.9,
          maxTokens: 300,
          images: [],
        }),
        node("response", "response", 0, 0, {}),
      ],
      edges: [
        edge("e1", "inputs", "photo", "crop-wide", "image"),
        edge("e2", "inputs", "photo", "crop-detail", "image"),
        edge("e3", "inputs", "brief", "llm", "prompt"),
        edge("e4", "crop-wide", "image", "llm", "images"),
        edge("e5", "crop-detail", "image", "llm", "images"),
        edge("e6", "llm", "response", "response", "result"),
      ],
    }),
  },
];

export function findTemplate(id: string): WorkflowTemplate | undefined {
  return TEMPLATES.find((template) => template.id === id);
}

/** Deep-clone a template graph with fresh node ids so clones never collide. */
export function cloneGraph(source: Graph): Graph {
  const idMap = new Map(
    source.nodes.map((item) => [item.id, crypto.randomUUID()]),
  );
  return {
    version: 1,
    nodes: source.nodes.map((item) => ({
      ...item,
      id: idMap.get(item.id) as string,
      position: { ...item.position },
      data: JSON.parse(JSON.stringify(item.data)) as Record<string, unknown>,
    })),
    edges: source.edges.map((item) => ({
      ...item,
      id: `e_${crypto.randomUUID().slice(0, 8)}`,
      source: idMap.get(item.source) as string,
      target: idMap.get(item.target) as string,
    })),
  };
}
