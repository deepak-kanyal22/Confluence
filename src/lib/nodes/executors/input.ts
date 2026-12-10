import type { NodeExecutor } from "@/lib/engine/types";
import { readInputFields } from "@/lib/nodes/definitions";

/**
 * Inputs are resolved from the node's own fields. Each field id is its output
 * handle, so downstream nodes are wired to a specific field rather than to an
 * index that could shift when fields are reordered.
 */
export const inputExecutor: NodeExecutor = async ({ node }) => {
  const output: Record<string, unknown> = {};
  for (const field of readInputFields(node.data)) {
    output[field.id] = field.value;
  }
  return output;
};
