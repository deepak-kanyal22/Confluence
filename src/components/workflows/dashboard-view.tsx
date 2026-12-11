"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  Download,
  ExternalLink,
  FileJson,
  LayoutTemplate,
  MoreHorizontal,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Workflow as WorkflowIcon,
} from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Dropdown, MenuItem, MenuSeparator } from "@/components/ui/dropdown";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { WorkflowThumbnail } from "@/components/workflows/workflow-thumbnail";
import { NewWorkflowButton } from "@/components/shell/new-workflow-button";
import { TEMPLATES, cloneGraph } from "@/lib/workflows/templates";
import { relativeTime } from "@/lib/utils/format";
import type {
  WorkflowDetail,
  WorkflowSummary,
} from "@/lib/workflows/types";

class ApiError extends Error {}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;
  if (!response.ok) {
    throw new ApiError(data.error ?? `Request failed (${response.status})`);
  }
  return data;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "workflow"
  );
}

export function DashboardView({ workflows }: { workflows: WorkflowSummary[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [renameTarget, setRenameTarget] = useState<WorkflowSummary | null>(
    null,
  );
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WorkflowSummary | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return workflows;
    return workflows.filter((workflow) =>
      `${workflow.name} ${workflow.description ?? ""}`
        .toLowerCase()
        .includes(needle),
    );
  }, [query, workflows]);

  function openRename(workflow: WorkflowSummary) {
    setRenameTarget(workflow);
    setRenameValue(workflow.name);
  }

  async function saveRename() {
    if (!renameTarget || renaming) return;
    const name = renameValue.trim();
    if (!name) {
      toast.error("Name is required");
      return;
    }
    setRenaming(true);
    try {
      await api(`/api/workflows/${renameTarget.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      toast.success("Workflow renamed");
      setRenameTarget(null);
      router.refresh();
    } catch (error) {
      toast.error(
        "Could not rename the workflow",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setRenaming(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api(`/api/workflows/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Workflow deleted", deleteTarget.name);
      setDeleteTarget(null);
      router.refresh();
    } catch (error) {
      toast.error(
        "Could not delete the workflow",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setDeleting(false);
    }
  }

  async function duplicate(workflow: WorkflowSummary) {
    if (pendingId) return;
    setPendingId(workflow.id);
    try {
      const copy = await api<{ id: string; name: string }>(
        `/api/workflows/${workflow.id}/duplicate`,
        { method: "POST" },
      );
      toast.success("Workflow duplicated", copy.name);
      router.refresh();
    } catch (error) {
      toast.error(
        "Could not duplicate the workflow",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setPendingId(null);
    }
  }

  async function exportWorkflow(workflow: WorkflowSummary) {
    try {
      const data = await api<{ workflow: WorkflowDetail }>(
        `/api/workflows/${workflow.id}`,
      );
      const payload = {
        app: "Confluence",
        version: 1,
        name: data.workflow.name,
        description: data.workflow.description,
        graph: data.workflow.graph,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${slugify(workflow.name)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("Workflow exported");
    } catch (error) {
      toast.error(
        "Could not export the workflow",
        error instanceof Error ? error.message : undefined,
      );
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-950">
            Workflows
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Design pipelines, run them, and compare results over time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="h-4 w-4" aria-hidden />
            Import
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setTemplatesOpen(true)}
          >
            <LayoutTemplate className="h-4 w-4" aria-hidden />
            Templates
          </Button>
          <NewWorkflowButton />
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search workflows…"
            aria-label="Search workflows"
            className="pl-9"
          />
        </div>
        <p className="text-xs text-slate-500">
          {query.trim()
            ? `${filtered.length} of ${workflows.length} workflows`
            : `${workflows.length} workflow${workflows.length === 1 ? "" : "s"}`}
        </p>
      </div>

      {!workflows.length ? (
        <EmptyState
          className="mt-8"
          icon={<WorkflowIcon className="h-5 w-5" />}
          title="Your first workflow starts here"
          description="Create a blank canvas, start from a template, or import a workflow you exported earlier."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <NewWorkflowButton />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setTemplatesOpen(true)}
              >
                <LayoutTemplate className="h-4 w-4" aria-hidden />
                Browse templates
              </Button>
            </div>
          }
        />
      ) : filtered.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((workflow) => (
            <article
              key={workflow.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-panel"
            >
              <Link
                href={`/workflows/${workflow.id}`}
                className="block p-3"
                aria-label={`Open ${workflow.name}`}
              >
                <div className="relative overflow-hidden rounded-xl bg-slate-50 ring-1 ring-slate-200/70">
                  <WorkflowThumbnail
                    preview={workflow.preview}
                    className="h-36 w-full"
                  />
                  <div className="absolute left-2 top-2">
                    {workflow.lastRunStatus ? (
                      <StatusBadge status={workflow.lastRunStatus} />
                    ) : (
                      <Badge tone="slate">Draft</Badge>
                    )}
                  </div>
                </div>
              </Link>

              <div className="flex flex-1 flex-col px-4 pb-3">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/workflows/${workflow.id}`}
                    className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-900 hover:text-brand-700"
                  >
                    {workflow.name}
                  </Link>
                  <Dropdown
                    align="end"
                    trigger={(props) => (
                      <button
                        {...props}
                        type="button"
                        aria-label={`Actions for ${workflow.name}`}
                        className="rounded-md p-1 text-slate-400 opacity-100 transition hover:bg-slate-100 hover:text-ink-900 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    )}
                  >
                    {(close) => (
                      <>
                        <MenuItem
                          icon={<ExternalLink className="h-4 w-4" />}
                          onClick={() => {
                            close();
                            router.push(`/workflows/${workflow.id}`);
                          }}
                        >
                          Open
                        </MenuItem>
                        <MenuItem
                          icon={<Pencil className="h-4 w-4" />}
                          onClick={() => {
                            close();
                            openRename(workflow);
                          }}
                        >
                          Rename
                        </MenuItem>
                        <MenuItem
                          icon={<Copy className="h-4 w-4" />}
                          onClick={() => {
                            close();
                            void duplicate(workflow);
                          }}
                        >
                          Duplicate
                        </MenuItem>
                        <MenuItem
                          icon={<Download className="h-4 w-4" />}
                          onClick={() => {
                            close();
                            void exportWorkflow(workflow);
                          }}
                        >
                          Export JSON
                        </MenuItem>
                        <MenuSeparator />
                        <MenuItem
                          tone="danger"
                          icon={<Trash2 className="h-4 w-4" />}
                          onClick={() => {
                            close();
                            setDeleteTarget(workflow);
                          }}
                        >
                          Delete
                        </MenuItem>
                      </>
                    )}
                  </Dropdown>
                </div>

                <p className="mt-1 line-clamp-2 min-h-9 text-xs leading-relaxed text-slate-500">
                  {workflow.description ||
                    "No description yet. Open the workflow to add one."}
                </p>

                <div className="mt-auto flex items-center justify-between gap-3 pt-3 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <WorkflowIcon className="h-3.5 w-3.5" aria-hidden />
                    {workflow.nodeCount} node
                    {workflow.nodeCount === 1 ? "" : "s"}
                  </span>
                  <span>
                    {workflow.runCount} run
                    {workflow.runCount === 1 ? "" : "s"}
                  </span>
                  <span title={new Date(workflow.updatedAt).toLocaleString()}>
                    {relativeTime(workflow.updatedAt)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          compact
          className="mt-8"
          icon={<Search className="h-5 w-5" />}
          title="No workflows match that search"
          description="Try a different word, or clear the search to see everything."
          action={
            <Button variant="secondary" size="sm" onClick={() => setQuery("")}>
              Clear search
            </Button>
          }
        />
      )}

      {/* Rename */}
      <Dialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename workflow"
        description="The name appears in your dashboard and on every run."
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRenameTarget(null)}
            >
              Cancel
            </Button>
            <Button size="sm" loading={renaming} onClick={() => void saveRename()}>
              Save name
            </Button>
          </>
        }
      >
        <Field label="Workflow name" htmlFor="rename-workflow">
          <Input
            id="rename-workflow"
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            maxLength={120}
            autoFocus
            onKeyDown={(event) => {
              if (event.key === "Enter") void saveRename();
            }}
          />
        </Field>
      </Dialog>

      {/* Delete */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete workflow?"
        description="This also removes its run history. This cannot be undone."
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={() => void confirmDelete()}
            >
              Delete workflow
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          <span className="font-medium text-ink-900">{deleteTarget?.name}</span>{" "}
          has {deleteTarget?.runCount ?? 0} recorded run
          {deleteTarget?.runCount === 1 ? "" : "s"}.
        </p>
      </Dialog>

      <TemplateDialog
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
      />
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}

function TemplateDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  async function applyTemplate(templateId: string) {
    if (pending) return;
    const template = TEMPLATES.find((item) => item.id === templateId);
    if (!template) return;
    setPending(template.id);
    try {
      const created = await api<{ id: string }>("/api/workflows", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: template.name,
          description: template.description,
          graph: cloneGraph(template.graph),
        }),
      });
      toast.success("Workflow created from template", template.name);
      onClose();
      router.push(`/workflows/${created.id}`);
    } catch (error) {
      toast.error(
        "Could not create the workflow",
        error instanceof Error ? error.message : undefined,
      );
      setPending(null);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Start from a template"
      description="Every template is a real, runnable graph. Copy it and make it yours."
      size="lg"
    >
      <ul className="space-y-3 py-1">
        {TEMPLATES.map((template) => (
          <li
            key={template.id}
            className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-ink-900">
                  {template.name}
                </h3>
                {template.requiresAi ? (
                  <Badge tone="amber">
                    <Sparkles className="h-3 w-3" aria-hidden />
                    Needs a provider
                  </Badge>
                ) : (
                  <Badge tone="brand">Runs offline</Badge>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-500">
                {template.description}
              </p>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {template.graph.nodes.length} nodes ·{" "}
                {template.graph.edges.length} connections
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              loading={pending === template.id}
              disabled={Boolean(pending) && pending !== template.id}
              onClick={() => void applyTemplate(template.id)}
            >
              Use template
            </Button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

function ImportDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function reset() {
    setFile(null);
    setError(null);
    setPending(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function submit() {
    if (!file || pending) return;
    setError(null);
    setPending(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const graph = (parsed.graph ?? parsed) as Record<string, unknown>;
      if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
        throw new Error("That file does not contain a workflow graph.");
      }
      const name =
        typeof parsed.name === "string" && parsed.name.trim()
          ? parsed.name.trim()
          : file.name.replace(/\.json$/i, "");
      const description =
        typeof parsed.description === "string" ? parsed.description : undefined;

      const created = await api<{ id: string }>("/api/workflows", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, description, graph }),
      });
      toast.success("Workflow imported", name);
      onClose();
      reset();
      router.push(`/workflows/${created.id}`);
    } catch (caught) {
      setError(
        caught instanceof SyntaxError
          ? "That file is not valid JSON."
          : caught instanceof Error
            ? caught.message
            : "Could not import the workflow.",
      );
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => {
        onClose();
        reset();
      }}
      title="Import a workflow"
      description="Select a JSON file exported from Confluence."
      size="sm"
      footer={
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onClose();
              reset();
            }}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            loading={pending}
            disabled={!file}
            onClick={() => void submit()}
          >
            Import workflow
          </Button>
        </>
      }
    >
      <div className="space-y-3 py-1">
        <label
          htmlFor="workflow-file"
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center transition-colors hover:border-brand-400 hover:bg-brand-50/40"
        >
          <FileJson className="h-6 w-6 text-slate-400" aria-hidden />
          <span className="mt-2 text-sm font-medium text-ink-800">
            {file ? file.name : "Choose a JSON file"}
          </span>
          <span className="mt-1 text-xs text-slate-400">
            Exported Confluence workflows only
          </span>
          <input
            ref={inputRef}
            id="workflow-file"
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setError(null);
            }}
          />
        </label>
        {error ? (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
