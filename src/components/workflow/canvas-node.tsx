"use client";

import { memo, useEffect } from "react";
import { Handle, Position, useUpdateNodeInternals, type NodeProps } from "@xyflow/react";
import {
  Bot,
  Braces,
  CheckCircle2,
  CircleDashed,
  Crop as CropIcon,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Loader2,
  MinusCircle,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { ResultValue } from "@/components/workflow/result-value";
import { useNodeRuntime } from "@/components/workflow/runtime-context";
import { PORT_COLORS, type NodeType } from "@/lib/domain";
import { NODE_DEFINITIONS, portsForNode, readInputFields, templateVariables } from "@/lib/nodes/definitions";
import { cn } from "@/lib/utils/cn";
import { formatDuration, truncate } from "@/lib/utils/format";

const META: Record<NodeType, { icon: LucideIcon; chip: string }> = {
  input: { icon: Layers, chip: "bg-brand-50 text-brand-700" },
  template: { icon: Braces, chip: "bg-amber-50 text-amber-700" },
  crop: { icon: CropIcon, chip: "bg-sky-50 text-sky-700" },
  llm: { icon: Bot, chip: "bg-violet-50 text-violet-700" },
  response: { icon: GitBranch, chip: "bg-rose-50 text-rose-700" },
};

const PROVIDER_LABEL: Record<string, string> = {
  auto: "Auto provider",
  gemini: "Gemini",
  openai: "OpenAI-compatible",
  ollama: "Ollama",
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function RuntimeBadge({ nodeId }: { nodeId: string }) {
  const runtime = useNodeRuntime(nodeId);
  if (!runtime) return null;

  const glyph = {
    RUNNING: <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" aria-hidden />,
    SUCCESS: <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" aria-hidden />,
    FAILED: <XCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden />,
    SKIPPED: <MinusCircle className="h-3.5 w-3.5 text-slate-400" aria-hidden />,
    CANCELLED: <MinusCircle className="h-3.5 w-3.5 text-slate-400" aria-hidden />,
    PENDING: <CircleDashed className="h-3.5 w-3.5 text-slate-300" aria-hidden />,
  }[runtime.status];

  return (
    <span
      className="flex items-center gap-1.5"
      title={runtime.error ?? undefined}
    >
      {runtime.durationMs ? (
        <span className="font-mono text-[10px] text-slate-400">
          {formatDuration(runtime.durationMs)}
        </span>
      ) : null}
      {glyph}
    </span>
  );
}

function InputPreview({ data }: { data: Record<string, unknown> }) {
  const fields = readInputFields(data);
  if (!fields.length) {
    return <p className="text-[11px] text-slate-400">No fields yet</p>;
  }
  return (
    <ul className="space-y-1.5">
      {fields.slice(0, 4).map((field) => (
        <li
          key={field.id}
          className="flex items-center gap-2 rounded-md bg-slate-50 px-2 py-1.5 text-[11px] ring-1 ring-slate-200/70"
        >
          {field.type === "image" ? (
            <ImageIcon className="h-3 w-3 shrink-0 text-sky-500" aria-hidden />
          ) : (
            <Layers className="h-3 w-3 shrink-0 text-amber-500" aria-hidden />
          )}
          <span className="shrink-0 font-medium text-ink-700">
            {field.label || field.key}
          </span>
          <span className="min-w-0 flex-1 truncate text-right text-slate-400">
            {field.value ? truncate(field.value, 26) : "empty"}
          </span>
        </li>
      ))}
      {fields.length > 4 ? (
        <li className="pl-1 text-[10px] text-slate-400">
          +{fields.length - 4} more
        </li>
      ) : null}
    </ul>
  );
}

function TemplatePreview({ data }: { data: Record<string, unknown> }) {
  const template = text(data.template);
  const variables = templateVariables(template);
  return (
    <div className="space-y-2">
      <p className="rounded-md bg-slate-50 px-2 py-1.5 text-[10px] leading-relaxed text-slate-500 ring-1 ring-slate-200/70">
        {template ? truncate(template.replace(/\s+/g, " "), 110) : "Empty template"}
      </p>
      {variables.length ? (
        <div className="flex flex-wrap gap-1">
          {variables.slice(0, 4).map((name) => (
            <span
              key={name}
              className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[9px] text-amber-700"
            >
              {name}
            </span>
          ))}
          {variables.length > 4 ? (
            <span className="text-[9px] text-slate-400">+{variables.length - 4}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function CropPreview({ data }: { data: Record<string, unknown> }) {
  const x = Math.min(100, Math.max(0, numberOr(data.x, 0)));
  const y = Math.min(100, Math.max(0, numberOr(data.y, 0)));
  const width = Math.min(100, Math.max(1, numberOr(data.width, 100)));
  const height = Math.min(100, Math.max(1, numberOr(data.height, 100)));
  return (
    <div className="space-y-1.5">
      <div className="relative h-16 overflow-hidden rounded-md bg-slate-100 ring-1 ring-slate-200">
        <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(45deg,#cbd5e1_25%,transparent_25%,transparent_50%,#cbd5e1_50%,#cbd5e1_75%,transparent_75%,transparent)] [background-size:10px_10px]" />
        <div
          className="absolute border-2 border-sky-500 bg-sky-400/20"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: `${Math.min(width, 100 - x)}%`,
            height: `${Math.min(height, 100 - y)}%`,
          }}
        />
      </div>
      <p className="font-mono text-[10px] text-slate-400">
        {x}% / {y}% · {width}% × {height}%
      </p>
    </div>
  );
}

function LlmPreview({ data }: { data: Record<string, unknown> }) {
  const provider = text(data.provider) || "auto";
  const model = text(data.model);
  const prompt = text(data.prompt) || text(data.systemPrompt);
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1">
        <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[9px] font-medium text-violet-700">
          {PROVIDER_LABEL[provider] ?? provider}
        </span>
        {model ? (
          <span className="max-w-[140px] truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] text-slate-500">
            {model}
          </span>
        ) : null}
      </div>
      <p className="line-clamp-3 text-[10px] leading-relaxed text-slate-500">
        {prompt ? prompt.replace(/\s+/g, " ") : "Prompt is connected or empty"}
      </p>
    </div>
  );
}

function ResponsePreview({ nodeId }: { nodeId: string }) {
  const runtime = useNodeRuntime(nodeId);
  const result = runtime?.output?.result;
  if (result === undefined || result === null) {
    return (
      <p className="rounded-md bg-slate-50 px-2 py-2 text-[10px] text-slate-400 ring-1 ring-slate-200/70">
        The final result appears here after a run.
      </p>
    );
  }
  return (
    <div className="max-h-28 overflow-hidden rounded-md bg-slate-50 p-2 ring-1 ring-slate-200/70">
      <ResultValue value={result} className="!text-[11px]" />
    </div>
  );
}

function CanvasNodeComponent({ id, type, data, selected }: NodeProps) {
  const updateNodeInternals = useUpdateNodeInternals();
  const runtime = useNodeRuntime(id);
  const nodeType = (type ?? "template") as NodeType;
  const definition = NODE_DEFINITIONS[nodeType];
  const meta = META[nodeType] ?? META.template;
  const Icon = meta.icon;

  const ports = portsForNode({ type: nodeType, data });
  const signature = [...ports.inputs, ...ports.outputs]
    .map((port) => `${port.id}:${port.type}`)
    .join("|");

  useEffect(() => {
    updateNodeInternals(id);
  }, [signature, id, updateNodeInternals]);

  const customLabel = text(data.label);
  const title = customLabel || definition.label;

  const classes = cn(
    "w-[264px] rounded-xl border border-slate-200 bg-white shadow-node transition-[box-shadow,border-color,opacity]",
    selected && "border-brand-400 ring-2 ring-brand-500/40",
    runtime?.status === "RUNNING" && "node-running",
    runtime?.status === "FAILED" && "node-failed",
    (runtime?.status === "CANCELLED" || runtime?.status === "SKIPPED") &&
      "node-cancelled",
  );

  return (
    <div
      className={classes}
      title={runtime?.error ?? undefined}
      data-node-type={nodeType}
    >
      <div className="flex items-center gap-2 px-3 pb-2 pt-2.5">
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
            meta.chip,
          )}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-semibold text-ink-900">{title}</p>
          <p className="truncate text-[9px] uppercase tracking-wide text-slate-400">
            {definition.label}
          </p>
        </div>
        <RuntimeBadge nodeId={id} />
      </div>

      <div className="px-3 pb-3">
        {nodeType === "input" ? <InputPreview data={data} /> : null}
        {nodeType === "template" ? <TemplatePreview data={data} /> : null}
        {nodeType === "crop" ? <CropPreview data={data} /> : null}
        {nodeType === "llm" ? <LlmPreview data={data} /> : null}
        {nodeType === "response" ? <ResponsePreview nodeId={id} /> : null}
      </div>

      {ports.inputs.length || ports.outputs.length ? (
        <div className="border-t border-slate-100 py-1">
          {ports.inputs.map((port) => (
            <div
              key={`in-${port.id}`}
              className="relative flex h-7 items-center px-3"
            >
              <Handle
                type="target"
                position={Position.Left}
                id={port.id}
                title={`${port.label} (${port.type})`}
                style={{ background: PORT_COLORS[port.type] }}
              />
              <span className="flex min-w-0 items-center gap-1.5 text-[10px] text-slate-500">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: PORT_COLORS[port.type] }}
                  aria-hidden
                />
                <span className="truncate">{port.label}</span>
                {port.required ? (
                  <span className="text-rose-400" title="Required" aria-hidden>
                    *
                  </span>
                ) : null}
              </span>
            </div>
          ))}
          {ports.outputs.map((port) => (
            <div
              key={`out-${port.id}`}
              className="relative flex h-7 items-center justify-end px-3"
            >
              <span className="flex min-w-0 items-center gap-1.5 text-[10px] text-slate-500">
                <span className="truncate">{port.label}</span>
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: PORT_COLORS[port.type] }}
                  aria-hidden
                />
              </span>
              <Handle
                type="source"
                position={Position.Right}
                id={port.id}
                title={`${port.label} (${port.type})`}
                style={{ background: PORT_COLORS[port.type] }}
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export const CanvasNode = memo(CanvasNodeComponent);
