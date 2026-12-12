"use client";

import {
  Bot,
  Braces,
  Crop as CropIcon,
  GitBranch,
  Layers,
  Plus,
  type LucideIcon,
} from "lucide-react";
import type { NodeType } from "@/lib/domain";
import { isProtectedNode } from "@/lib/nodes/definitions";
import type { CanvasNode } from "@/lib/workflow/canvas";
import { cn } from "@/lib/utils/cn";

const ITEMS: Array<{
  type: NodeType;
  icon: LucideIcon;
  name: string;
  hint: string;
  chip: string;
}> = [
  {
    type: "input",
    icon: Layers,
    name: "Inputs",
    hint: "Text and image values",
    chip: "bg-brand-50 text-brand-700",
  },
  {
    type: "template",
    icon: Braces,
    name: "Template",
    hint: "Compose text with variables",
    chip: "bg-amber-50 text-amber-700",
  },
  {
    type: "crop",
    icon: CropIcon,
    name: "Crop image",
    hint: "Crop locally with sharp",
    chip: "bg-sky-50 text-sky-700",
  },
  {
    type: "llm",
    icon: Bot,
    name: "LLM",
    hint: "Prompt a language model",
    chip: "bg-violet-50 text-violet-700",
  },
  {
    type: "response",
    icon: GitBranch,
    name: "Response",
    hint: "Collect the final result",
    chip: "bg-rose-50 text-rose-700",
  },
];

export function NodePicker({
  nodes,
  onAdd,
}: {
  nodes: CanvasNode[];
  onAdd: (type: NodeType) => void;
}) {
  return (
    <div className="w-56 rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-panel backdrop-blur">
      <p className="px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        Add a node
      </p>
      <ul className="space-y-0.5">
        {ITEMS.map((item) => {
          const exists = nodes.some((node) => node.type === item.type);
          const locked = exists && isProtectedNode({ type: item.type });
          const disabled = exists && (item.type === "input" || item.type === "response");
          return (
            <li key={item.type}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onAdd(item.type)}
                title={disabled ? `Only one ${item.name} node is allowed` : item.hint}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
                  disabled
                    ? "cursor-not-allowed opacity-50"
                    : "hover:bg-slate-50",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                    item.chip,
                  )}
                >
                  <item.icon className="h-3.5 w-3.5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-medium text-ink-800">
                    {item.name}
                  </span>
                  <span className="block truncate text-[10px] text-slate-400">
                    {disabled ? "Already added" : item.hint}
                  </span>
                </span>
                {disabled ? null : (
                  <Plus className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden />
                )}
                {locked && !disabled ? (
                  <span className="sr-only">Required node</span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
