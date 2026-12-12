"use client";

import { createContext, useContext } from "react";
import type { NodeStatus } from "@/lib/domain";

export type NodeRuntime = {
  status: NodeStatus;
  inputs?: Record<string, unknown[]> | null;
  output?: Record<string, unknown> | null;
  error?: string | null;
  durationMs?: number | null;
  startedAt?: string | null;
  finishedAt?: string | null;
};

const RuntimeContext = createContext<Record<string, NodeRuntime>>({});

export const RuntimeProvider = RuntimeContext.Provider;

export function useNodeRuntime(nodeId: string): NodeRuntime | undefined {
  return useContext(RuntimeContext)[nodeId];
}
