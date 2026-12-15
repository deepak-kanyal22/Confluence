"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type NodeTypes,
  type OnEdgesChange,
  type OnNodesChange,
  type OnSelectionChangeParams,
} from "@xyflow/react";
import {
  ArrowLeft,
  Check,
  CirclePlay,
  History,
  Keyboard,
  LayoutGrid,
  Loader2,
  PanelRight,
  Play,
  Plus,
  Settings2,
  Sparkles,
  Square,
  TriangleAlert,
  X,
} from "lucide-react";
import { CanvasNode } from "@/components/workflow/canvas-node";
import { HistoryPanel } from "@/components/workflow/history-panel";
import { Inspector } from "@/components/workflow/inspector";
import { NodePicker } from "@/components/workflow/node-picker";
import { RunPanel, type RunInfo } from "@/components/workflow/run-panel";
import {
  RuntimeProvider,
  type NodeRuntime,
} from "@/components/workflow/runtime-context";
import type { AiStatus } from "@/components/workflow/types";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import type { NodeType } from "@/lib/domain";
import type { EngineEvent } from "@/lib/engine/types";
import { checkConnection } from "@/lib/graph/analysis";
import { layoutGraph } from "@/lib/graph/layout";
import { createNode, isProtectedNode } from "@/lib/nodes/definitions";
import {
  edgeAppearance,
  nodesToGraph,
  portsForCanvasNode,
  pruneInvalidEdges,
  toCanvasEdges,
  toCanvasNode,
  toCanvasNodes,
  type CanvasNode as CanvasNodeType,
} from "@/lib/workflow/canvas";
import type { RunSummary, WorkflowDetail } from "@/lib/workflows/types";
import { formatDuration } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const nodeTypes: NodeTypes = {
  input: CanvasNode,
  template: CanvasNode,
  crop: CanvasNode,
  llm: CanvasNode,
  response: CanvasNode,
};

const TERMINAL = new Set(["SUCCESS", "FAILED", "PARTIAL", "CANCELLED"]);

const MINIMAP_COLORS: Record<string, string> = {
  input: "#14b8a6",
  template: "#f59e0b",
  crop: "#0284c7",
  llm: "#7c3aed",
  response: "#e11d48",
};

type SaveState = "saved" | "dirty" | "saving" | "error";
type TabId = "node" | "run" | "history";

type SnapshotNode = {
  nodeId: string;
  nodeType: string;
  nodeLabel: string;
  status: string;
  inputs: unknown;
  output: unknown;
  error: string | null;
  durationMs: number | null;
  startedAt: string | null;
  finishedAt: string | null;
};

type SnapshotPayload = {
  kind: "snapshot";
  run: {
    id: string;
    status: string;
    scope: string;
    error: string | null;
    durationMs: number | null;
    startedAt: string;
    finishedAt: string | null;
  };
  nodes: SnapshotNode[];
};

type RunDetailPayload = {
  run: {
    id: string;
    status: string;
    scope: string;
    error: string | null;
    durationMs: number | null;
    startedAt: string;
    nodeRuns: SnapshotNode[];
  };
};

const SHORTCUTS: ReadonlyArray<readonly [readonly string[], string]> = [
  [["⌘", "S"], "Save the workflow"],
  [["⌘", "↵"], "Run the whole graph"],
  [["⌫"], "Delete the selected node"],
  [["⇧", "drag"], "Select several nodes"],
  [["space", "drag"], "Pan the canvas"],
  [["?"], "Show this list"],
];

export function WorkflowEditor({ workflow }: { workflow: WorkflowDetail }) {
  return (
    <ReactFlowProvider>
      <Editor workflow={workflow} />
    </ReactFlowProvider>
  );
}

function Editor({ workflow }: { workflow: WorkflowDetail }) {
  const initialNodes = useMemo(() => toCanvasNodes(workflow.graph), [workflow.graph]);
  const initialEdges = useMemo(
    () => toCanvasEdges(workflow.graph, initialNodes),
    [workflow.graph, initialNodes],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasNodeType>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);
  const [name, setName] = useState(workflow.name);
  const [description, setDescription] = useState(workflow.description ?? "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("run");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const [ai, setAi] = useState<AiStatus | null>(null);
  const [runtime, setRuntime] = useState<Record<string, NodeRuntime>>({});
  const [runInfo, setRunInfo] = useState<RunInfo | null>(null);
  const [running, setRunning] = useState(false);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const { screenToFlowPosition, fitView, setCenter } = useReactFlow();

  // The canvas sits beside a fixed-width inspector. React Flow's initial
  // `fitView` can run before that panel occupies its final width, which leaves
  // the right-hand node clipped. Refit once after the first layout settles.
  const didFitRef = useRef(false);
  useEffect(() => {
    if (didFitRef.current) return;
    didFitRef.current = true;
    const timer = window.setTimeout(() => {
      void fitView({ padding: "10%", maxZoom: 1.05 });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [fitView]);

  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  const nameRef = useRef(name);
  const descriptionRef = useRef(description);
  const saveStateRef = useRef(saveState);
  const infoRef = useRef(runInfo);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);
  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);
  useEffect(() => {
    nameRef.current = name;
  }, [name]);
  useEffect(() => {
    descriptionRef.current = description;
  }, [description]);
  useEffect(() => {
    saveStateRef.current = saveState;
  }, [saveState]);
  useEffect(() => {
    infoRef.current = runInfo;
  }, [runInfo]);

  const revisionRef = useRef(0);
  const savingRef = useRef(false);
  const inflightRef = useRef<Promise<boolean> | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const ownRunRef = useRef<string | null>(null);

  const markDirty = useCallback(() => {
    revisionRef.current += 1;
    setRevision(revisionRef.current);
    setSaveError(null);
    setSaveState("dirty");
  }, []);

  const persist = useCallback(async (): Promise<boolean> => {
    const rev = revisionRef.current;
    setSaveState("saving");
    try {
      const response = await fetch(`/api/workflows/${workflow.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: nameRef.current.trim() || "Untitled workflow",
          description: descriptionRef.current.trim() || null,
          graph: nodesToGraph(nodesRef.current, edgesRef.current),
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? `Save failed (${response.status})`);
      }
      if (revisionRef.current === rev) {
        setSaveState("saved");
        setSaveError(null);
      } else {
        setSaveState("dirty");
        setRevision((value) => value + 1);
      }
      return true;
    } catch (error) {
      setSaveState("error");
      setSaveError(error instanceof Error ? error.message : "Save failed");
      return false;
    } finally {
      savingRef.current = false;
    }
  }, [workflow.id]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (inflightRef.current) {
      await inflightRef.current.catch(() => false);
    }
    if (savingRef.current) return false;
    savingRef.current = true;
    const promise = persist();
    inflightRef.current = promise;
    try {
      return await promise;
    } finally {
      if (inflightRef.current === promise) inflightRef.current = null;
    }
  }, [persist]);

  /* ── Autosave ─────────────────────────────────────────────────────────── */

  useEffect(() => {
    if (saveState !== "dirty") return;
    const timer = window.setTimeout(() => {
      void saveNow();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [saveState, revision, saveNow]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (saveStateRef.current !== "saved") {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (
        saveStateRef.current === "dirty" ||
        saveStateRef.current === "error" ||
        saveStateRef.current === "saving"
      ) {
        // Best-effort flush when navigating away inside the app.
        void fetch(`/api/workflows/${workflow.id}`, {
          method: "PATCH",
          keepalive: true,
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: nameRef.current.trim() || "Untitled workflow",
            description: descriptionRef.current.trim() || null,
            graph: nodesToGraph(nodesRef.current, edgesRef.current),
          }),
        }).catch(() => {});
      }
    };
  }, [workflow.id]);

  /* ── AI status ────────────────────────────────────────────────────────── */

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/ai/status")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: AiStatus | null) => {
        if (!cancelled && data) setAi(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  /* ── Run streaming ────────────────────────────────────────────────────── */

  const applySnapshot = useCallback((payload: SnapshotPayload) => {
    const map: Record<string, NodeRuntime> = {};
    for (const row of payload.nodes) {
      map[row.nodeId] = {
        status: row.status as NodeRuntime["status"],
        inputs: (row.inputs ?? {}) as Record<string, unknown[]>,
        output: (row.output ?? null) as Record<string, unknown> | null,
        error: row.error,
        durationMs: row.durationMs,
        startedAt: row.startedAt,
        finishedAt: row.finishedAt,
      };
    }
    setRuntime(map);
    setRunInfo({
      id: payload.run.id,
      status: payload.run.status as RunInfo["status"],
      error: payload.run.error,
      durationMs: payload.run.durationMs,
      startedAt: payload.run.startedAt,
      scope: payload.run.scope,
    });
    setRunning(payload.run.status === "RUNNING");
  }, []);

  const loadHistory = useCallback(async (): Promise<RunSummary[]> => {
    setHistoryLoading(true);
    try {
      const response = await fetch(`/api/workflows/${workflow.id}/runs`);
      if (!response.ok) return [];
      const data = (await response.json()) as { runs: RunSummary[] };
      setRuns(data.runs);
      return data.runs;
    } catch {
      return [];
    } finally {
      setHistoryLoading(false);
    }
  }, [workflow.id]);

  const attachRun = useCallback(
    (runId: string) => {
      eventSourceRef.current?.close();
      setRunning(true);
      const source = new EventSource(`/api/runs/${runId}/events`);
      eventSourceRef.current = source;

      const shutdown = () => {
        source.close();
        if (eventSourceRef.current === source) eventSourceRef.current = null;
        setRunning(false);
      };

      source.onmessage = (event) => {
        let payload: SnapshotPayload | EngineEvent;
        try {
          payload = JSON.parse(event.data) as SnapshotPayload | EngineEvent;
        } catch {
          return;
        }

        if ("kind" in payload && payload.kind === "snapshot") {
          applySnapshot(payload);
          if (!TERMINAL.has(payload.run.status)) return;
          shutdown();
          return;
        }

        const engineEvent = payload as EngineEvent;
        if (engineEvent.type === "node:start") {
          setRuntime((prev) => ({
            ...prev,
            [engineEvent.nodeId]: {
              ...prev[engineEvent.nodeId],
              status: "RUNNING",
              inputs: engineEvent.inputs,
              error: null,
              startedAt: engineEvent.startedAt,
              finishedAt: null,
            },
          }));
          return;
        }

        if (engineEvent.type === "node:finish") {
          setRuntime((prev) => ({
            ...prev,
            [engineEvent.nodeId]: {
              ...prev[engineEvent.nodeId],
              status: engineEvent.status,
              output: engineEvent.output,
              error: engineEvent.error,
              durationMs: engineEvent.durationMs,
              startedAt: engineEvent.startedAt,
              finishedAt: engineEvent.finishedAt,
            },
          }));
          return;
        }

        setRunInfo((prev) => ({
          id: engineEvent.runId,
          status: engineEvent.status as RunInfo["status"],
          error: engineEvent.error,
          durationMs: engineEvent.durationMs,
          startedAt: prev?.startedAt ?? new Date().toISOString(),
          scope: prev?.scope ?? null,
        }));

        if (TERMINAL.has(engineEvent.status)) {
          shutdown();
          void loadHistory();
          if (ownRunRef.current === runId) {
            ownRunRef.current = null;
            if (engineEvent.status === "SUCCESS") {
              toast.success(
                "Run succeeded",
                `Finished in ${formatDuration(engineEvent.durationMs)}`,
              );
            } else if (engineEvent.status === "CANCELLED") {
              toast.info("Run cancelled");
            } else {
              toast.error(
                "Run did not fully succeed",
                engineEvent.error ?? "Open the run panel for details.",
              );
            }
          }
        }
      };
    },
    [applySnapshot, loadHistory],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const list = await loadHistory();
      if (cancelled) return;
      const latest = list[0];
      if (latest?.status === "RUNNING") {
        setTab("run");
        attachRun(latest.id);
      }
    })();
    return () => {
      cancelled = true;
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
    };
  }, [loadHistory, attachRun]);

  const saveErrorRef = useRef(saveError);

  useEffect(() => {
    saveErrorRef.current = saveError;
  }, [saveError]);

  const startRun = useCallback(
    async (scope: "FULL" | "SINGLE", nodeIds: string[] = []) => {
      if (running) return;
      const saved = await saveNow();
      if (!saved) {
        toast.error("Could not save before running", saveErrorRef.current ?? undefined);
        return;
      }
      setRuntime({});
      setRunInfo(null);
      setRunning(true);
      setTab("run");
      setSidebarOpen(true);
      try {
        const response = await fetch(`/api/workflows/${workflow.id}/runs`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ scope, nodeIds }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          runId?: string;
          error?: string;
        };
        if (!response.ok || !data.runId) {
          throw new Error(data.error ?? "Could not start the run");
        }
        ownRunRef.current = data.runId;
        attachRun(data.runId);
      } catch (error) {
        setRunning(false);
        setRunInfo(null);
        toast.error(
          "Could not start the run",
          error instanceof Error ? error.message : undefined,
        );
      }
    },
    [running, saveNow, workflow.id, attachRun],
  );

  const cancel = useCallback(async () => {
    const id = infoRef.current?.id;
    if (!id) return;
    try {
      await fetch(`/api/runs/${id}/cancel`, { method: "POST" });
    } catch {
      toast.error("Could not cancel the run");
    }
  }, []);

  const openRun = useCallback(
    async (runId: string) => {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      try {
        const response = await fetch(`/api/runs/${runId}`);
        const data = (await response.json().catch(() => ({}))) as
          | RunDetailPayload
          | { error?: string };
        if (!response.ok || !("run" in data)) {
          throw new Error("error" in data ? data.error : "Run not found");
        }
        const run = data.run;
        const map: Record<string, NodeRuntime> = {};
        for (const row of run.nodeRuns) {
          map[row.nodeId] = {
            status: row.status as NodeRuntime["status"],
            inputs: (row.inputs ?? {}) as Record<string, unknown[]>,
            output: (row.output ?? null) as Record<string, unknown> | null,
            error: row.error,
            durationMs: row.durationMs,
            startedAt: row.startedAt,
            finishedAt: row.finishedAt,
          };
        }
        setRuntime(map);
        setRunInfo({
          id: run.id,
          status: run.status as RunInfo["status"],
          error: run.error,
          durationMs: run.durationMs,
          startedAt: run.startedAt,
          scope: run.scope,
        });
        setRunning(run.status === "RUNNING");
        setTab("run");
        setSidebarOpen(true);
        if (run.status === "RUNNING") attachRun(run.id);
      } catch (error) {
        toast.error(
          "Could not load that run",
          error instanceof Error ? error.message : undefined,
        );
      }
    },
    [attachRun],
  );

  /* ── Canvas interactions ──────────────────────────────────────────────── */

  const handleNodesChange = useCallback<OnNodesChange<CanvasNodeType>>(
    (changes) => {
      onNodesChange(changes);
      // `dimensions` changes are React Flow measuring nodes; treating them as
      // edits would mark a freshly loaded graph dirty and trigger a no-op save.
      const structural = changes
        .toArray()
        .some(
          (change) =>
            change.type === "position" ||
            change.type === "remove" ||
            change.type === "add" ||
            change.type === "replace",
        );
      if (structural) markDirty();
    },
    [onNodesChange, markDirty],
  );

  const handleEdgesChange = useCallback<OnEdgesChange<Edge>>(
    (changes) => {
      onEdgesChange(changes);
      const structural = changes
        .toArray()
        .some(
          (change) =>
            change.type === "remove" ||
            change.type === "add" ||
            change.type === "replace",
        );
      if (structural) markDirty();
    },
    [onEdgesChange, markDirty],
  );

  const onSelectionChange = useCallback(({ nodes: selection }: OnSelectionChangeParams) => {
    const id = selection[0]?.id ?? null;
    setSelectedId(id);
    if (id) {
      setTab("node");
      setSidebarOpen(true);
    }
  }, []);

  const isValidConnection = useCallback((connection: Edge | Connection) => {
    const graph = nodesToGraph(nodesRef.current, edgesRef.current);
    return checkConnection(graph, connection).ok;
  }, []);

  const onConnect = useCallback(
    (connection: Connection) => {
      const graph = nodesToGraph(nodesRef.current, edgesRef.current);
      const check = checkConnection(graph, connection);
      if (!check.ok) {
        toast.error("Connection not allowed", check.reason);
        return;
      }
      const source = nodesRef.current.find((node) => node.id === connection.source);
      const port = source
        ? portsForCanvasNode(source).outputs.find(
            (item) => item.id === connection.sourceHandle,
          )
        : undefined;
      setEdges((prev) =>
        addEdge(
          {
            ...connection,
            id: `e_${crypto.randomUUID().slice(0, 8)}`,
            type: "smoothstep",
            ...edgeAppearance(port?.type),
          },
          prev,
        ),
      );
      markDirty();
    },
    [setEdges, markDirty],
  );

  const addNode = useCallback(
    (type: NodeType) => {
      if (
        (type === "input" || type === "response") &&
        nodesRef.current.some((node) => node.type === type)
      ) {
        toast.info(`A workflow can only have one ${type === "input" ? "Inputs" : "Response"} node`);
        return;
      }
      const center = screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2.2,
      });
      const drift = (nodesRef.current.length % 5) * 28;
      const node = createNode(type, {
        x: center.x - 132 + drift,
        y: center.y - 90 + drift,
      });
      setNodes((prev) => [
        ...prev.map((item) => ({ ...item, selected: false })),
        { ...toCanvasNode(node), selected: true },
      ]);
      setSelectedId(node.id);
      setTab("node");
      setSidebarOpen(true);
      setPickerOpen(false);
      markDirty();
      window.setTimeout(() => void fitView({ padding: 0.25, duration: 260 }), 60);
    },
    [screenToFlowPosition, setNodes, markDirty, fitView],
  );

  const updateNodeData = useCallback(
    (nodeId: string, patch: Record<string, unknown>) => {
      const nextNodes = nodesRef.current.map((node) =>
        node.id === nodeId ? { ...node, data: { ...node.data, ...patch } } : node,
      );
      const pruned = pruneInvalidEdges(nextNodes, edgesRef.current);
      setNodes(nextNodes);
      setEdges(pruned.edges);
      if (pruned.removed) {
        toast.info(
          `${pruned.removed} connection${pruned.removed === 1 ? "" : "s"} removed`,
          "A handle no longer exists after that edit.",
        );
      }
      markDirty();
    },
    [setNodes, setEdges, markDirty],
  );

  const duplicateNode = useCallback(
    (nodeId: string) => {
      const source = nodesRef.current.find((node) => node.id === nodeId);
      if (!source || !source.type) return;
      if (isProtectedNode({ type: source.type as NodeType })) return;
      const copy = createNode(
        source.type as NodeType,
        { x: source.position.x + 48, y: source.position.y + 48 },
        structuredClone(source.data),
      );
      setNodes((prev) => [
        ...prev.map((node) => ({ ...node, selected: false })),
        { ...toCanvasNode(copy), selected: true },
      ]);
      setSelectedId(copy.id);
      markDirty();
      toast.success("Node duplicated");
    },
    [setNodes, markDirty],
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      const target = nodesRef.current.find((node) => node.id === nodeId);
      if (!target) return;
      if (target.type && isProtectedNode({ type: target.type })) {
        toast.info("That node is required and cannot be deleted");
        return;
      }
      setNodes((prev) => prev.filter((node) => node.id !== nodeId));
      setEdges((prev) =>
        prev.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
      );
      setSelectedId(null);
      markDirty();
    },
    [setNodes, setEdges, markDirty],
  );

  const selectNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) =>
        prev.map((node) => ({ ...node, selected: node.id === nodeId })),
      );
      setSelectedId(nodeId);
      setTab("node");
      setSidebarOpen(true);
      const node = nodesRef.current.find((item) => item.id === nodeId);
      if (node) {
        void setCenter(node.position.x + 132, node.position.y + 100, {
          zoom: 1,
          duration: 320,
        });
      }
    },
    [setNodes, setCenter],
  );

  const tidy = useCallback(() => {
    const graph = nodesToGraph(nodesRef.current, edgesRef.current);
    const laid = layoutGraph(graph);
    const positions = new Map(laid.nodes.map((node) => [node.id, node.position]));
    setNodes((prev) =>
      prev.map((node) => ({
        ...node,
        position: positions.get(node.id) ?? node.position,
      })),
    );
    markDirty();
    window.setTimeout(() => void fitView({ padding: 0.2, duration: 320 }), 60);
  }, [setNodes, markDirty, fitView]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveNow();
        return;
      }
      if (mod && event.key === "Enter") {
        event.preventDefault();
        void startRun("FULL");
      }
      if (event.key === "?" && !mod) {
        const target = event.target as HTMLElement | null;
        const typing =
          target?.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
        if (!typing) {
          event.preventDefault();
          setShortcutsOpen((open) => !open);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saveNow, startRun]);

  const selectedNode = nodes.find((node) => node.id === selectedId) ?? null;
  const activeProvider = ai?.providers.find(
    (provider) => provider.id === ai.activeProvider,
  );

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col lg:h-dvh">
      <header className="flex h-14 shrink-0 items-center gap-1.5 border-b border-slate-200 bg-white px-2 sm:gap-2 sm:px-3">
        <Link
          href="/dashboard"
          aria-label="Back to workflows"
          className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink-900"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="min-w-0 flex-1">
          <input
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              markDirty();
            }}
            maxLength={120}
            aria-label="Workflow name"
            className="w-full max-w-[280px] truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-[13px] font-semibold text-ink-900 transition-colors hover:border-slate-200 focus:border-slate-300 focus:outline-none sm:text-sm"
          />
          <div className="flex items-center gap-1.5 px-1.5 text-[10px] text-slate-400">
            {saveState === "saving" ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                Saving…
              </>
            ) : saveState === "dirty" ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Unsaved changes
              </>
            ) : saveState === "error" ? (
              <button
                type="button"
                className="flex items-center gap-1 text-rose-600 hover:text-rose-700"
                onClick={() =>
                  toast.error("Could not save", saveError ?? undefined)
                }
              >
                <TriangleAlert className="h-3 w-3" aria-hidden />
                Save failed
              </button>
            ) : (
              <>
                <Check className="h-3 w-3 text-brand-500" aria-hidden />
                Saved
              </>
            )}
          </div>
        </div>

        <Link
          href="/settings#ai"
          className={cn(
            "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors md:inline-flex",
            ai?.available
              ? "border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100"
              : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100",
          )}
          title={ai?.available ? "AI provider configured" : "Configure an AI provider"}
        >
          <Sparkles className="h-3 w-3" aria-hidden />
          {ai ? (ai.available ? activeProvider?.label ?? "AI ready" : "No AI provider") : "AI status"}
        </Link>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setPickerOpen(true)}
          title="Add a node"
        >
          <Plus className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Add node</span>
        </Button>

        <Button
          variant="secondary"
          size="icon"
          className="hidden sm:inline-flex"
          onClick={() => setShortcutsOpen(true)}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
        >
          <Keyboard className="h-4 w-4" aria-hidden />
        </Button>

        <Button
          variant="secondary"
          size="sm"
          className="hidden sm:inline-flex"
          onClick={tidy}
          title="Auto layout"
        >
          <LayoutGrid className="h-4 w-4" aria-hidden />
          <span className="hidden md:inline">Layout</span>
        </Button>

        <Button
          variant="secondary"
          size="sm"
          className="hidden lg:inline-flex"
          onClick={() => {
            setTab("history");
            setSidebarOpen(true);
            void loadHistory();
          }}
        >
          <History className="h-4 w-4" aria-hidden />
          <span className="hidden xl:inline">History</span>
        </Button>

        {selectedNode && !running ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void startRun("SINGLE", [selectedNode.id])}
            title="Run only the selected node"
            className="hidden sm:inline-flex"
          >
            <CirclePlay className="h-4 w-4" aria-hidden />
            <span className="hidden xl:inline">Run node</span>
          </Button>
        ) : null}

        <Button
          variant="secondary"
          size="icon"
          className="lg:hidden"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open run panel"
        >
          <PanelRight className="h-4 w-4" />
        </Button>

        {running ? (
          <Button variant="secondary" size="sm" onClick={() => void cancel()}>
            <Square className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-hidden />
            Cancel
          </Button>
        ) : (
          <Button size="sm" onClick={() => void startRun("FULL")}>
            <Play className="h-3.5 w-3.5" aria-hidden />
            Run
          </Button>
        )}
      </header>

      <div className="relative flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <RuntimeProvider value={runtime}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onConnect={onConnect}
              onSelectionChange={onSelectionChange}
              isValidConnection={isValidConnection}
              fitView
              fitViewOptions={{ padding: "10%", maxZoom: 1.05 }}
              minZoom={0.2}
              maxZoom={1.8}
              snapToGrid
              snapGrid={[20, 20]}
              deleteKeyCode={["Backspace", "Delete"]}
              defaultEdgeOptions={{ type: "smoothstep" }}
              connectionLineStyle={{ stroke: "#0d9488", strokeWidth: 2 }}
              className="bg-slate-50"
              proOptions={{ hideAttribution: true }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={22}
                size={1}
                color="#cbd5e1"
              />
              <Controls showInteractive={false} />
              <MiniMap
                pannable
                zoomable
                className="!hidden sm:!block"
                nodeColor={(node) => MINIMAP_COLORS[node.type ?? ""] ?? "#94a3b8"}
                maskColor="rgb(241 245 249 / 0.7)"
              />
            </ReactFlow>
          </RuntimeProvider>
        </div>

        {sidebarOpen ? (
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-ink-950/30 backdrop-blur-[1px] lg:hidden"
          />
        ) : null}

        <aside
          className={cn(
            "fixed inset-y-0 right-0 z-40 flex w-[350px] max-w-[92vw] flex-col border-l border-slate-200 bg-white shadow-2xl transition-transform duration-200",
            "lg:static lg:z-auto lg:w-[350px] lg:max-w-none lg:translate-x-0 lg:shadow-none",
            sidebarOpen ? "translate-x-0" : "translate-x-full",
          )}
        >
          <div className="flex h-11 shrink-0 items-center justify-between gap-1 border-b border-slate-200 px-2">
            <div role="tablist" aria-label="Workflow panels" className="flex gap-0.5">
              {(
                [
                  ["node", "Node", Settings2],
                  ["run", "Run", Play],
                  ["history", "History", History],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                    tab === id
                      ? "bg-slate-100 text-ink-900"
                      : "text-slate-500 hover:text-ink-900",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {label}
                  {id === "run" && running ? (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500" />
                  ) : null}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close panel"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink-900 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="scroll-slim min-h-0 flex-1 overflow-y-auto">
            {tab === "node" ? (
              <Inspector
                node={selectedNode}
                edges={edges}
                runtime={runtime}
                ai={ai}
                description={description}
                onDescriptionChange={(value) => {
                  setDescription(value);
                  markDirty();
                }}
                onChange={updateNodeData}
                onDuplicate={duplicateNode}
                onDelete={deleteNode}
              />
            ) : null}
            {tab === "run" ? (
              <RunPanel
                info={runInfo}
                runtime={runtime}
                nodes={nodes}
                hasSelection={Boolean(selectedNode)}
                ai={ai}
                running={running}
                onRun={() => void startRun("FULL")}
                onRunSelected={() =>
                  selectedNode
                    ? void startRun("SINGLE", [selectedNode.id])
                    : undefined
                }
                onCancel={() => void cancel()}
                onSelectNode={selectNode}
              />
            ) : null}
            {tab === "history" ? (
              <HistoryPanel
                runs={runs}
                loading={historyLoading}
                onRefresh={() => void loadHistory()}
                onOpen={(runId) => void openRun(runId)}
              />
            ) : null}
          </div>
        </aside>
      </div>

      <Dialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add a node"
        description="Pick a step to drop into the canvas."
        size="sm"
      >
        <div className="flex justify-center py-2">
          <NodePicker nodes={nodes} onAdd={addNode} />
        </div>
      </Dialog>

      <Dialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Keyboard shortcuts"
        description="Canvas actions, without leaving the graph."
        size="sm"
      >
        <dl className="divide-y divide-slate-100 text-[12px]">
          {SHORTCUTS.map(([keys, label]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-4 py-2"
            >
              <dt className="text-slate-600">{label}</dt>
              <dd className="flex shrink-0 gap-1">
                {keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-ink-700 shadow-[inset_0_-1px_0_rgb(15_23_42/0.08)]"
                  >
                    {key}
                  </kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
          Use Ctrl instead of ⌘ on Windows and Linux. Press ? anywhere on the
          canvas to reopen this list.
        </p>
      </Dialog>
    </div>
  );
}
