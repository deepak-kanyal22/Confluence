"use client";

import type { Edge } from "@xyflow/react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Braces,
  Circle,
  Copy,
  Crop as CropIcon,
  ImagePlus,
  Info,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { ImageInput } from "@/components/workflow/image-input";
import { ResultValue } from "@/components/workflow/result-value";
import type { NodeRuntime } from "@/components/workflow/runtime-context";
import type { AiStatus } from "@/components/workflow/types";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { PORT_COLORS, type NodeType } from "@/lib/domain";
import {
  NODE_DEFINITIONS,
  isProtectedNode,
  newInputField,
  readInputFields,
  templateVariables,
} from "@/lib/nodes/definitions";
import type { CanvasNode } from "@/lib/workflow/canvas";
import { formatDuration } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asValues(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2.5 border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
      <div>
        <h3 className="text-[12px] font-semibold text-ink-900">{title}</h3>
        {description ? (
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function ConnectedTag() {
  return (
    <Badge tone="brand">
      <Circle className="h-2 w-2 fill-current" aria-hidden />
      Connected
    </Badge>
  );
}

function RuntimeNotice({ runtime }: { runtime?: NodeRuntime }) {
  if (!runtime || runtime.status === "PENDING") return null;
  return (
    <div
      className={cn(
        "rounded-lg border px-3 py-2",
        runtime.status === "FAILED"
          ? "border-rose-200 bg-rose-50/70"
          : runtime.status === "SUCCESS"
            ? "border-brand-200 bg-brand-50/60"
            : "border-slate-200 bg-slate-50",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <StatusBadge status={runtime.status} />
        <span className="font-mono text-[10px] text-slate-400">
          {formatDuration(runtime.durationMs)}
        </span>
      </div>
      {runtime.error ? (
        <p className="mt-1.5 break-words text-[11px] leading-relaxed text-rose-700">
          {runtime.error}
        </p>
      ) : null}
      {runtime.status === "SUCCESS" && runtime.output ? (
        <div className="mt-2">
          <ResultValue value={runtime.output} className="!text-[11px]" />
        </div>
      ) : null}
    </div>
  );
}

function InputsEditor({
  node,
  onChange,
}: {
  node: CanvasNode;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const fields = readInputFields(node.data);

  function setFields(next: ReturnType<typeof readInputFields>) {
    onChange({ fields: next });
  }

  function updateField(id: string, patch: Record<string, unknown>) {
    setFields(fields.map((field) => (field.id === id ? { ...field, ...patch } : field)));
  }

  return (
    <Section
      title="Fields"
      description="Each field becomes an output handle downstream nodes can connect to."
    >
      <div className="space-y-2">
        {fields.map((field) => (
          <div
            key={field.id}
            className="space-y-2 rounded-lg border border-slate-200 p-2.5"
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                  field.type === "image"
                    ? "bg-sky-50 text-sky-700"
                    : "bg-amber-50 text-amber-700",
                )}
              >
                {field.type === "image" ? (
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Braces className="h-3.5 w-3.5" aria-hidden />
                )}
              </span>
              <Input
                value={field.label}
                onChange={(event) => updateField(field.id, { label: event.target.value })}
                aria-label="Field label"
                className="h-8 text-xs"
                maxLength={60}
              />
              <button
                type="button"
                onClick={() => setFields(fields.filter((item) => item.id !== field.id))}
                aria-label={`Remove ${field.label || field.key}`}
                className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            {field.type === "text" ? (
              <Textarea
                value={field.value}
                onChange={(event) => updateField(field.id, { value: event.target.value })}
                placeholder="Default text for a run"
                rows={2}
                className="min-h-16 text-xs"
                aria-label="Field value"
              />
            ) : (
              <ImageInput
                value={field.value}
                onChange={(value) => updateField(field.id, { value })}
              />
            )}
          </div>
        ))}
        {!fields.length ? (
          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400">
            Add a field to start wiring this workflow.
          </p>
        ) : null}
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setFields([...fields, newInputField("text", fields)])}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Text field
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setFields([...fields, newInputField("image", fields)])}
        >
          <ImagePlus className="h-3.5 w-3.5" aria-hidden />
          Image field
        </Button>
      </div>
    </Section>
  );
}

function TemplateEditor({
  node,
  connected,
  onChange,
}: {
  node: CanvasNode;
  connected: Set<string>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const template = text(node.data.template);
  const values = asValues(node.data.values);
  const variables = templateVariables(template);

  return (
    <Section
      title="Template"
      description="Reference connected values with {{name}}. Variables without a connection fall back to the static value."
    >
      <Textarea
        value={template}
        onChange={(event) => onChange({ template: event.target.value })}
        rows={5}
        className="min-h-28 font-mono text-[12px]"
        placeholder={"Summarise this for a {{audience}}:\n\n{{text}}"}
        aria-label="Template text"
      />
      {variables.length ? (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Variables
          </p>
          {variables.map((name) => (
            <div key={name} className="flex items-center gap-2">
              <code className="w-24 shrink-0 truncate rounded bg-amber-50 px-1.5 py-1 font-mono text-[10px] text-amber-700">
                {name}
              </code>
              {connected.has(name) ? (
                <ConnectedTag />
              ) : (
                <Input
                  value={text(values[name])}
                  onChange={(event) =>
                    onChange({ values: { ...values, [name]: event.target.value } })
                  }
                  placeholder="Static value"
                  className="h-8 text-xs"
                  aria-label={`Value for ${name}`}
                />
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
          <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          Add a {"{{variable}}"} to create input handles on the node.
        </p>
      )}
    </Section>
  );
}

function CropEditor({
  node,
  onChange,
}: {
  node: CanvasNode;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const dimensions = [
    ["x", "Offset X", 0],
    ["y", "Offset Y", 0],
    ["width", "Width", 100],
    ["height", "Height", 100],
  ] as const;

  return (
    <Section
      title="Crop region"
      description="Percentages of the source image. The result is re-encoded as WebP and stored as a new upload."
    >
      <div className="grid grid-cols-2 gap-2">
        {dimensions.map(([key, label, fallback]) => (
          <Field key={key} label={label} htmlFor={`crop-${key}`}>
            <Input
              id={`crop-${key}`}
              type="number"
              min={key === "width" || key === "height" ? 1 : 0}
              max={100}
              step={1}
              value={numberOr(node.data[key], fallback)}
              onChange={(event) =>
                onChange({ [key]: Number(event.target.value) })
              }
              className="h-9 text-xs"
            />
          </Field>
        ))}
      </div>
      <Section title="Fallback image" description="Used when no image is connected to the node.">
        <ImageInput
          value={text(node.data.imageUrl)}
          onChange={(value) => onChange({ imageUrl: value })}
        />
      </Section>
    </Section>
  );
}

function LlmEditor({
  node,
  connected,
  ai,
  onChange,
}: {
  node: CanvasNode;
  connected: Set<string>;
  ai: AiStatus | null;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const provider = text(node.data.provider, "auto");
  const temperature = numberOr(node.data.temperature, 0.7);
  const maxTokens = numberOr(node.data.maxTokens, 1024);

  return (
    <Section
      title="Model"
      description="The node-level provider wins. Auto uses the first configured provider on the server."
    >
      <Field label="Provider" htmlFor="llm-provider">
        <Select
          id="llm-provider"
          value={provider}
          onChange={(event) => onChange({ provider: event.target.value })}
          className="h-9 text-xs"
        >
          <option value="auto">Auto (server default)</option>
          <option value="gemini">Google Gemini</option>
          <option value="openai">OpenAI-compatible</option>
          <option value="ollama">Ollama</option>
        </Select>
      </Field>

      {ai ? (
        <ul className="space-y-1 rounded-lg bg-slate-50 px-2.5 py-2 ring-1 ring-slate-200/70">
          {ai.providers.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 text-[10px]"
            >
              <span className="flex items-center gap-1.5 text-slate-600">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    item.configured ? "bg-brand-500" : "bg-slate-300",
                  )}
                />
                {item.label}
              </span>
              <span className="truncate font-mono text-slate-400">
                {item.configured ? item.model : "not configured"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <Field label="Model override" htmlFor="llm-model" hint="Optional">
        <Input
          id="llm-model"
          value={text(node.data.model)}
          onChange={(event) => onChange({ model: event.target.value })}
          placeholder="Provider default"
          className="h-9 font-mono text-xs"
          maxLength={120}
        />
      </Field>

      <Field
        label="Prompt"
        htmlFor="llm-prompt"
        hint={connected.has("prompt") ? "Connected input wins" : undefined}
      >
        <Textarea
          id="llm-prompt"
          value={text(node.data.prompt)}
          onChange={(event) => onChange({ prompt: event.target.value })}
          placeholder="Ask the model something…"
          rows={3}
          className="min-h-20 text-xs"
        />
      </Field>

      <Field
        label="System prompt"
        htmlFor="llm-system"
        hint={connected.has("system") ? "Connected input wins" : undefined}
      >
        <Textarea
          id="llm-system"
          value={text(node.data.systemPrompt)}
          onChange={(event) => onChange({ systemPrompt: event.target.value })}
          placeholder="Optional persona or rules"
          rows={2}
          className="min-h-16 text-xs"
        />
      </Field>

      {connected.has("images") ? (
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <ConnectedTag />
          Images are sent to the model as vision inputs.
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Temperature" htmlFor="llm-temperature" hint={temperature.toFixed(1)}>
          <input
            id="llm-temperature"
            type="range"
            min={0}
            max={2}
            step={0.1}
            value={temperature}
            onChange={(event) =>
              onChange({ temperature: Number(event.target.value) })
            }
            className="h-9 w-full accent-brand-600"
          />
        </Field>
        <Field label="Max tokens" htmlFor="llm-tokens">
          <Input
            id="llm-tokens"
            type="number"
            min={1}
            max={8192}
            step={1}
            value={maxTokens}
            onChange={(event) =>
              onChange({ maxTokens: Number(event.target.value) })
            }
            className="h-9 text-xs"
          />
        </Field>
      </div>
    </Section>
  );
}

function ResponseEditor({ runtime }: { runtime?: NodeRuntime }) {
  const result = runtime?.output?.result;
  return (
    <Section
      title="Final result"
      description="Connect any output to this node. Its value is shown after each run."
    >
      {result === undefined || result === null ? (
        <p className="rounded-lg border border-dashed border-slate-200 px-3 py-5 text-center text-[11px] text-slate-400">
          Run the workflow to collect a result.
        </p>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
          <ResultValue value={result} />
        </div>
      )}
    </Section>
  );
}

export function Inspector({
  node,
  edges,
  runtime,
  ai,
  description,
  onDescriptionChange,
  onChange,
  onDuplicate,
  onDelete,
}: {
  node: CanvasNode | null;
  edges: Edge[];
  runtime: Record<string, NodeRuntime>;
  ai: AiStatus | null;
  description: string;
  onDescriptionChange: (value: string) => void;
  onChange: (nodeId: string, patch: Record<string, unknown>) => void;
  onDuplicate: (nodeId: string) => void;
  onDelete: (nodeId: string) => void;
}) {
  if (!node || !node.type) {
    return <WorkflowOverview description={description} onDescriptionChange={onDescriptionChange} ai={ai} />;
  }

  const nodeType = node.type as NodeType;
  const definition = NODE_DEFINITIONS[nodeType];
  const connected = new Set(
    edges
      .filter((edge) => edge.target === node.id && edge.targetHandle)
      .map((edge) => edge.targetHandle as string),
  );
  const nodeRuntime = runtime[node.id];
  const Icon =
    nodeType === "input"
      ? Layers
      : nodeType === "template"
        ? Braces
        : nodeType === "crop"
          ? CropIcon
          : nodeType === "response"
            ? Sparkles
            : Bot;

  function change(patch: Record<string, unknown>) {
    if (!node) return;
    onChange(node.id, patch);
  }

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-start gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink-900">{definition.label}</h2>
          <p className="text-[11px] leading-relaxed text-slate-500">
            {definition.summary}
          </p>
        </div>
      </div>

      <RuntimeNotice runtime={nodeRuntime} />

      <Field label="Node name" htmlFor="node-label" hint="Optional">
        <Input
          id="node-label"
          value={text(node.data.label)}
          onChange={(event) => change({ label: event.target.value })}
          placeholder={definition.label}
          className="h-9 text-xs"
          maxLength={60}
        />
      </Field>

      {nodeType === "input" ? <InputsEditor node={node} onChange={change} /> : null}
      {nodeType === "template" ? (
        <TemplateEditor node={node} connected={connected} onChange={change} />
      ) : null}
      {nodeType === "crop" ? <CropEditor node={node} onChange={change} /> : null}
      {nodeType === "llm" ? (
        <LlmEditor node={node} connected={connected} ai={ai} onChange={change} />
      ) : null}
      {nodeType === "response" ? (
        <ResponseEditor runtime={nodeRuntime} />
      ) : null}

      <div className="border-t border-slate-100 pt-3">
        {isProtectedNode({ type: nodeType }) ? (
          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
            This node is required by every workflow and cannot be deleted.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onDuplicate(node.id)}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden />
              Duplicate
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              onClick={() => onDelete(node.id)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Delete
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function WorkflowOverview({
  description,
  onDescriptionChange,
  ai,
}: {
  description: string;
  onDescriptionChange: (value: string) => void;
  ai: AiStatus | null;
}) {
  return (
    <div className="space-y-4 p-4">
      <div>
        <h2 className="text-sm font-semibold text-ink-900">Workflow</h2>
        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
          Select a node to edit it, or describe what this workflow is for.
        </p>
      </div>

      <Field label="Description" htmlFor="workflow-description">
        <Textarea
          id="workflow-description"
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          placeholder="What does this pipeline produce?"
          rows={3}
          className="text-xs"
          maxLength={500}
        />
      </Field>

      <Section title="AI providers" description="Configured on the server; credentials never reach the browser.">
        {ai ? (
          <>
            {!ai.available ? (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-2 text-[11px] leading-relaxed text-amber-800">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                No provider configured. Image and template nodes still run;
                LLM nodes fail with a clear message.
              </div>
            ) : null}
            <ul className="space-y-1.5">
              {ai.providers.map((provider) => (
                <li
                  key={provider.id}
                  className="flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        provider.configured ? "bg-brand-500" : "bg-slate-300",
                      )}
                    />
                    {provider.label}
                    {ai.activeProvider === provider.id ? (
                      <Badge tone="brand">Active</Badge>
                    ) : null}
                  </span>
                  <span className="truncate font-mono text-[10px] text-slate-400">
                    {provider.configured ? provider.model : "not configured"}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-[11px] text-slate-400">Checking providers…</p>
        )}
        <Link
          href="/settings#ai"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:text-brand-800"
        >
          Configure providers
          <ArrowUpRight className="h-3 w-3" aria-hidden />
        </Link>
      </Section>

      <Section title="Handle colours" description="Connections only accept matching types.">
        <ul className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
          {(
            [
              ["text", "Text"],
              ["image", "Image"],
              ["any", "Any"],
            ] as const
          ).map(([type, label]) => (
            <li key={type} className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: PORT_COLORS[type] }}
                aria-hidden
              />
              {label}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Shortcuts">
        <ul className="space-y-1 text-[11px] text-slate-500">
          <li>
            <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px]">⌘S</kbd>{" "}
            save now
          </li>
          <li>
            <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px]">⌘↵</kbd>{" "}
            run the workflow
          </li>
          <li>
            <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px]">Del</kbd>{" "}
            remove the selected node
          </li>
        </ul>
      </Section>
    </div>
  );
}
