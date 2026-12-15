# API reference

All routes are under `/api`, return JSON, and require the
`confluence_session` HttpOnly cookie unless noted. State-changing requests
(`POST`, `PATCH`, `DELETE`) reject a cross-site `Origin` header. Validation
failures use:

```json
{
  "error": "Invalid workflow",
  "details": { "fieldErrors": { "name": ["Give the workflow a name"] } }
}
```

| Status | Meaning |
| --- | --- |
| `400` | Malformed JSON or missing field |
| `401` | Not signed in |
| `403` | Cross-origin mutation or wrong password |
| `404` | Resource not found or owned by another account |
| `422` | Schema or graph validation failed |
| `429` | Rate limit or active-run cap |
| `503` | `/api/health` database probe failed |

## Authentication

### `POST /api/auth/sign-up`

```json
{ "name": "Ada Lovelace", "email": "ada@example.com", "password": "at-least-10-chars" }
```

Creates the user, starts a session, and returns `{ "user": { "id", "name", "email", "createdAt" } }`.

### `POST /api/auth/sign-in`

```json
{ "email": "ada@example.com", "password": "…" }
```

Rotates the session cookie. Rate limited per IP and email.

### `POST /api/auth/sign-out`

Destroys the current session and clears the cookie.

## Workflows

### `GET /api/workflows`

Returns `{ "workflows": WorkflowSummary[] }`, newest first. A summary contains
the graph preview, node/edge counts, run count, and last run status.

### `POST /api/workflows`

```json
{ "name": "My pipeline", "description": "Optional", "graph": { "version": 1, "nodes": [], "edges": [] } }
```

`graph` is optional; the default input → response seed is used. Custom graphs are
validated before storage.

### `GET /api/workflows/:id`

Returns `{ "workflow": WorkflowDetail }` including the full graph.

### `PATCH /api/workflows/:id`

Accepts any subset of `name`, `description`, `graph`. The graph is re-validated
and runs always use the persisted version.

### `DELETE /api/workflows/:id`

Deletes the workflow and cascades runs and node runs.

### `POST /api/workflows/:id/duplicate`

Copies the workflow and graph under a unique name.

## Runs

### `GET /api/workflows/:id/runs`

`{ "runs": RunSummary[] }` — the latest 40 runs for one workflow.

### `POST /api/workflows/:id/runs`

```json
{ "scope": "FULL", "nodeIds": [] }
```

`scope` is `FULL`, `PARTIAL`, or `SINGLE`; `nodeIds` selects the nodes for the
partial scopes. Returns `{ "runId": "…" }` immediately. Up to three runs per user
may be active. Execution uses the **saved** graph.

### `GET /api/runs?limit=40&workflowId=…&before=…`

Recent runs across every workflow the user owns. `limit` is clamped to 1–100.
Responses include `nextCursor`; pass it back as `before` to page backwards:

```json
{ "runs": [], "nextCursor": "cmxh…" }
```

The cursor is exclusive and the list is ordered by start time, then id, so runs
started in the same millisecond keep a stable order.

### `GET /api/runs/:id`

Returns `{ "run": RunDetail }` with every node run, its inputs, output, error,
timing, and the workflow summary.

### `GET /api/runs/:id/events`

Server-sent events (`text/event-stream`). The first message is a snapshot:

```json
{
  "kind": "snapshot",
  "run": { "id": "…", "status": "RUNNING", "scope": "FULL", "durationMs": null, "error": null, "startedAt": "…", "finishedAt": null, "workflowId": "…" },
  "nodes": [ { "nodeId": "…", "status": "SUCCESS", "inputs": {}, "output": {}, "error": null, "durationMs": 3, "startedAt": "…", "finishedAt": "…" } ]
}
```

Subsequent messages are engine events (`node:start`, `node:finish`,
`run:update`). Buffered events are replayed before the stream subscribes, so no
event is lost between the snapshot and live delivery. A heartbeat comment is sent
every 15 seconds. Terminal runs close the stream after the snapshot.

### `POST /api/runs/:id/cancel`

Aborts the in-process scheduler. Unknown or already-finished runs return an error
or a no-op response.

## Uploads

### `POST /api/uploads`

`multipart/form-data` with a `file` field. The route enforces a 25 MB request cap,
the configured image limit, and a 40-per-minute user rate limit. Images are
decoded, auto-rotated, re-encoded to WebP, and stored under `.data/uploads`.
Response (201):

```json
{
  "filename": "…webp",
  "url": "/api/files/….webp",
  "mimeType": "image/webp",
  "size": 218,
  "width": 320,
  "height": 240
}
```

### `GET /api/files/:name`

Serves an upload owned by the signed-in account with immutable cache headers and
`nosniff`. Another user's filename returns 404.

## Settings and account

### `GET /api/ai/status`

```json
{
  "available": false,
  "activeProvider": null,
  "mode": "auto",
  "providers": [
    { "id": "gemini", "label": "Google Gemini", "model": "gemini-2.5-flash-lite", "configured": false }
  ]
}
```

### `GET|PATCH /api/settings`

```json
{ "defaultProvider": "auto", "defaultModel": "gemini-2.5-flash-lite" }
```

`defaultProvider` must be `auto`, `gemini`, `openai`, or `ollama`. The saved
choice is used by LLM nodes set to `auto`.

### `PATCH /api/account`

```json
{ "name": "New name" }
```

### `POST /api/account/password`

```json
{ "currentPassword": "…", "newPassword": "…" }
```

Requires the current password, rate limited, and invalidates every other session.

### `DELETE /api/account`

```json
{ "password": "…" }
```

Deletes upload files, then the user (cascading workflows, runs, sessions). The
current session is destroyed.

## Operations

### `GET /api/health`

Public probe. Returns `200` when SQLite responds and `503` otherwise:

```json
{
  "status": "ok",
  "database": true,
  "ai": false,
  "provider": null,
  "uptimeSeconds": 42,
  "latencyMs": 1,
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```
