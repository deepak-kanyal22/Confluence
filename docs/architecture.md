# Architecture

Confluence is a single Next.js application with a strict split between server and
client code. The canvas is a client component; every read or write of workflow,
run, and upload data goes through an authenticated route handler. There is no
separate worker service: the scheduler runs in the Node process and publishes
events to an in-memory bus that the editor subscribes to over SSE.

## Layers

```text
┌────────────────────────────── Browser ──────────────────────────────┐
│ Landing · Auth forms · Dashboard · React Flow canvas · Runs/Settings│
│ fetch() → JSON APIs                      EventSource → /runs/:id/events
└───────────────────────────────┬─────────────────────────────────────┘
                                │ session cookie
┌───────────────────────────────▼─────────────────────────────────────┐
│ Next.js route handlers                                              │
│ authenticate · same-origin guard · zod validation · ownership checks│
└───────────────┬─────────────────────────────┬───────────────────────┘
                │                             │
       ┌────────▼────────┐           ┌────────▼────────┐
       │ Workflow service│           │ Run service     │
       │ CRUD, preview,  │           │ scope, seeds,   │
       │ last run        │           │ create run      │
       └────────┬────────┘           └────────┬────────┘
                │                             │
                │                    ┌────────▼────────┐
                │                    │ Scheduler       │  executeGraph
                │                    │ + executors     │  concurrency, abort
                │                    └───┬────────┬────┘
                │                        │        │
         ┌──────▼──────┐        ┌────────▼──┐  ┌──▼────────────┐
         │ Prisma      │        │ Recorder  │  │ Event bus     │
         │ SQLite      │        │ NodeRun   │  │ replay + TTL  │
         └─────────────┘        └───────────┘  └──┬────────────┘
                                                   │ SSE
                                            snapshot + events
```

- `src/lib/auth` — scrypt hashing, session creation/rotation, rate limiting.
- `src/lib/graph` — connection rules, validation, longest-path depth, scope
  resolution, deterministic layout, compact previews.
- `src/lib/workflows` — CRUD, unique naming, previews, starter templates.
- `src/lib/engine` — scheduler, executor contract, run service, event bus.
- `src/lib/nodes` — node catalogue, dynamic ports, five executors.
- `src/lib/ai` — provider request builders and status.
- `src/lib/uploads` — sharp pipeline, file storage, SSRF-filtered reads.

## Data model

```text
User 1─* Workflow 1─* Run 1─* NodeRun
  │         │
  │         └─ graph JSON: { version, nodes[], edges[] }
  ├─1 UserSettings (defaultProvider, defaultModel)
  ├─* Session (tokenHash, expiresAt)
  └─* Upload (filename, mimeType, size, width, height)
```

SQLite has no native enums; statuses are strings constrained by TypeScript unions
(`NodeStatus`, `RunStatus`, `RunScope`). Dates are stored by Prisma and serialised
to ISO strings at the API boundary. Graph and node payloads use Prisma `Json`.

## Graph rules

Every connection is checked before it is added and again when the full graph is
saved:

- source and target exist and are distinct;
- both handles exist on their node (dynamic handles included);
- port types are compatible (`any` accepts everything, otherwise exact match);
- non-multiple target handles accept a single incoming edge;
- adding the edge cannot create a cycle (depth-first reachability check);
- input and response nodes are single instances and cannot be deleted.

Templates expose one input handle per `{{variable}}`; input nodes expose one
output per field. Renaming a variable or deleting a field removes connections
whose handle disappeared, with a toast explaining what happened.

## Execution

1. **Persist first.** `POST /workflows/:id/runs` loads the stored graph. A client
   cannot submit a different graph to execute.
2. **Validate and scope.** The graph is validated, then `resolveScope` selects all
   nodes or the requested subset. Edges crossing into the subset become boundary
   inputs.
3. **Seed boundary values.** Boundary inputs come from the node's stored input
   fields first, then from that node's latest successful output in the workflow.
   This makes "run selected node" work without re-running upstream nodes.
4. **Schedule.** Each node creates a promise as soon as its in-scope upstreams
   settle. There are no level barriers: independent branches start immediately.
   A semaphore caps concurrency; each node gets an `AbortSignal` combined with a
   timeout signal.
5. **Record and emit.** The recorder writes `NodeRun` transitions; the same
   transitions are published to the event bus and streamed over SSE.
6. **Settle.** The run becomes `SUCCESS`, `FAILED`, `PARTIAL`, or `CANCELLED`.
   Downstream nodes of a failed node are marked `SKIPPED`. The run service
   detects runs left `RUNNING` by a crashed process and fails them.

Only three runs per user may be active. Cancellation aborts the run's
`AbortController`; executors receive the signal and the scheduler rejects pending
node promises even if an executor ignores it.

## Events

`RunEventBus` keeps a short per-run buffer. The SSE handler builds a snapshot from
the database, replays buffered events, then subscribes. Because replay and
subscription are synchronous, no event can slip between them. Terminal runs get a
snapshot and close; live runs receive a heartbeat every 15 seconds.

## Client state

The editor owns React Flow nodes, edges, selection, dirty state, runtime statuses,
and run metadata. It keeps a ref mirror of the latest graph so autosave and
shortcuts always read current values without widening effect dependencies.
Autosave debounces 900 ms, flushes with `keepalive` on navigation, and warns on
unload while dirty.

Run statuses live in a runtime context rather than inside node data, so streaming
does not mutate or persist the graph. Node components re-render when their own
status changes; the graph remains the single source of truth for layout and edges.

## Trade-offs

- **In-process execution** is simple and fast for a single Node server but does
  not survive a crash mid-run and does not scale across replicas. The run service
  already isolates a recorder boundary that a queue-backed worker could use.
- **SQLite** keeps setup to one file and is sufficient for a personal instance.
  Prisma's schema is portable to Postgres if multi-writer concurrency is needed.
- **Polling is avoided** for run state in the editor; SSE provides ordered
  events. The global runs page polls quietly only while a run is active.
- **React Flow** supplies interaction primitives, but persistence, validation,
  dynamic ports, and run overlays are implemented here.
