import type { NodeExecutor } from "@/lib/engine/types";

/** A run's displayable result is whatever reaches the Response node. */
export const responseExecutor: NodeExecutor = async ({ inputs }) => {
  const values = inputs.result ?? [];
  if (!values.length) {
    throw new Error("The Response node has no incoming result");
  }
  return { result: values[0] ?? null };
};
