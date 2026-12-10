import type { NodeExecutor } from "@/lib/engine/types";
import { templateVariables } from "@/lib/nodes/definitions";

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/**
 * Deterministic text composition. Useful without any AI provider: join a prompt
 * from a form field, prefix instructions, or assemble JSON-ish payloads.
 */
export const templateExecutor: NodeExecutor = async ({ node, inputs }) => {
  const template =
    typeof node.data.template === "string" ? node.data.template : "";
  const fallbackValues =
    node.data.values && typeof node.data.values === "object"
      ? (node.data.values as Record<string, unknown>)
      : {};

  const variables = templateVariables(template);
  const missing: string[] = [];

  const text = template.replace(
    /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g,
    (_match, name: string) => {
      const connected = inputs[name];
      if (connected && connected.length) {
        return toText(connected[0]);
      }
      if (name in fallbackValues) return toText(fallbackValues[name]);
      missing.push(name);
      return "";
    },
  );

  if (variables.length && missing.length === variables.length) {
    throw new Error(
      `No values for template variables: ${variables.join(", ")}`,
    );
  }

  return {
    text,
    variables: Object.fromEntries(
      variables.map((name) => [name, toText(inputs[name]?.[0])]),
    ),
  };
};
