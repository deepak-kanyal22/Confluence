import type {
  GraphNode,
  InputField,
  NodeType,
  PortDefinition,
  PortType,
} from "@/lib/domain";

export type NodeCategory = "io" | "ai" | "image" | "logic";

export type NodeDefinition = {
  type: NodeType;
  label: string;
  summary: string;
  category: NodeCategory;
  /** Input/response nodes anchor a workflow and cannot be deleted. */
  protected: boolean;
  singleton: boolean;
  inputs: PortDefinition[];
  outputs: PortDefinition[];
};

const port = (
  id: string,
  label: string,
  type: PortType,
  extra: Partial<PortDefinition> = {},
): PortDefinition => ({ id, label, type, ...extra });

export const NODE_DEFINITIONS: Record<NodeType, NodeDefinition> = {
  input: {
    type: "input",
    label: "Inputs",
    summary: "Declare text and image values a run starts from.",
    category: "io",
    protected: true,
    singleton: true,
    inputs: [],
    outputs: [],
  },
  llm: {
    type: "llm",
    label: "LLM",
    summary: "Send a prompt and optional images to a language model.",
    category: "ai",
    protected: false,
    singleton: false,
    inputs: [
      port("prompt", "Prompt", "text", { required: true }),
      port("system", "System prompt", "text"),
      port("images", "Images", "image", { multiple: true }),
    ],
    outputs: [port("response", "Response", "text")],
  },
  crop: {
    type: "crop",
    label: "Crop image",
    summary: "Crop an image by percentage bounds locally.",
    category: "image",
    protected: false,
    singleton: false,
    inputs: [port("image", "Image", "image", { required: true })],
    outputs: [port("image", "Cropped image", "image")],
  },
  template: {
    type: "template",
    label: "Template",
    summary: "Compose text from inputs using {{variables}}.",
    category: "logic",
    protected: false,
    singleton: false,
    inputs: [],
    outputs: [port("text", "Text", "text")],
  },
  response: {
    type: "response",
    label: "Response",
    summary: "Collect the final result of a run.",
    category: "io",
    protected: true,
    singleton: true,
    inputs: [port("result", "Result", "any", { required: true })],
    outputs: [],
  },
};

export const NODE_TYPES = Object.keys(NODE_DEFINITIONS) as NodeType[];

export function isNodeType(value: unknown): value is NodeType {
  return typeof value === "string" && value in NODE_DEFINITIONS;
}

export function nodeDefinition(type: NodeType): NodeDefinition {
  return NODE_DEFINITIONS[type];
}

export function isProtectedNode(node: Pick<GraphNode, "type">): boolean {
  return NODE_DEFINITIONS[node.type]?.protected ?? false;
}

/* ── Inputs node ─────────────────────────────────────────────────────────── */

export function readInputFields(data: Record<string, unknown>): InputField[] {
  const raw = data.fields;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const field = item as Record<string, unknown>;
    if (typeof field.id !== "string" || typeof field.key !== "string") {
      return [];
    }
    if (field.type !== "text" && field.type !== "image") return [];
    return [
      {
        id: field.id,
        key: field.key,
        label: typeof field.label === "string" ? field.label : field.key,
        type: field.type,
        value: typeof field.value === "string" ? field.value : "",
      },
    ];
  });
}

export function newInputField(
  type: "text" | "image",
  existing: InputField[],
): InputField {
  const base = type === "text" ? "text" : "image";
  let index = existing.length + 1;
  const keys = new Set(existing.map((field) => field.key));
  while (keys.has(`${base}_${index}`)) index += 1;
  return {
    id: crypto.randomUUID(),
    key: `${base}_${index}`,
    label: type === "text" ? `Text ${index}` : `Image ${index}`,
    type,
    value: "",
  };
}

/* ── Template node ───────────────────────────────────────────────────────── */

const TEMPLATE_TOKEN = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;

export function templateVariables(template: string): string[] {
  const seen = new Set<string>();
  for (const match of template.matchAll(TEMPLATE_TOKEN)) {
    seen.add(match[1]);
  }
  return [...seen].slice(0, 12);
}

/* ── Port resolution (static + dynamic handles) ──────────────────────────── */

export function portsForNode(node: Pick<GraphNode, "type" | "data">): {
  inputs: PortDefinition[];
  outputs: PortDefinition[];
} {
  const definition = NODE_DEFINITIONS[node.type];

  if (node.type === "input") {
    return {
      inputs: [],
      outputs: readInputFields(node.data).map((field) =>
        port(field.id, field.label || field.key, field.type),
      ),
    };
  }

  if (node.type === "template") {
    const template =
      typeof node.data.template === "string" ? node.data.template : "";
    return {
      inputs: templateVariables(template).map((name) =>
        port(name, name, "text"),
      ),
      outputs: definition.outputs,
    };
  }

  return { inputs: definition.inputs, outputs: definition.outputs };
}

export function findPort(
  node: Pick<GraphNode, "type" | "data">,
  side: "inputs" | "outputs",
  handleId: string | null | undefined,
): PortDefinition | undefined {
  if (!handleId) return undefined;
  return portsForNode(node)[side].find((item) => item.id === handleId);
}

/* ── Defaults ────────────────────────────────────────────────────────────── */

export function defaultDataFor(type: NodeType): Record<string, unknown> {
  switch (type) {
    case "input":
      return {
        fields: [
          {
            id: crypto.randomUUID(),
            key: "text_1",
            label: "Prompt",
            type: "text",
            value: "",
          },
        ],
      };
    case "llm":
      return {
        provider: "auto",
        model: "",
        prompt: "",
        systemPrompt: "",
        temperature: 0.7,
        maxTokens: 1024,
        images: [],
      };
    case "crop":
      return { x: 10, y: 10, width: 80, height: 80, imageUrl: "" };
    case "template":
      return { template: "Summarise: {{text}}", values: {} };
    case "response":
      return {};
  }
}

export function createNode(
  type: NodeType,
  position: { x: number; y: number },
  data: Record<string, unknown> = {},
): GraphNode {
  return {
    id: crypto.randomUUID(),
    type,
    position,
    data: { ...defaultDataFor(type), ...data },
  };
}
