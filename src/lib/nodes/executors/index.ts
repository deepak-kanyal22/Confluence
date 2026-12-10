import type { ExecutorMap } from "@/lib/engine/types";
import { cropExecutor } from "./crop";
import { inputExecutor } from "./input";
import { llmExecutor } from "./llm";
import { responseExecutor } from "./response";
import { templateExecutor } from "./template";

/** Node type -> implementation. Unknown types fail cleanly in the scheduler. */
export const executors: ExecutorMap = {
  input: inputExecutor,
  llm: llmExecutor,
  crop: cropExecutor,
  template: templateExecutor,
  response: responseExecutor,
};
