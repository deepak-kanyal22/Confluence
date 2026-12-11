# PROJECT STATUS — Confluence build

Last updated: during development, before the UI phase.

## Decisions

- **Source licence:** the original repository has no LICENSE file and no `license`
  field, so it is all rights reserved. **No source code was copied.** This project
  is an independent implementation of the same product concept (visual AI/image
  workflow canvas) with its own architecture, design system, naming and code.
- **Local-first stack:** email+password auth (scrypt + DB sessions), SQLite via
  Prisma, in-process concurrent DAG engine with SSE, sharp for image processing,
  optional Gemini / OpenAI-compatible / Ollama providers.
- **History:** brand-new git repository (no inherited commits), local identity
  `deepak-kanyal22 <deepakkanyal7479@gmail.com>`, destination remote not added yet.
- **Never push** until the user approves.

## Completed

- Next.js 16 + TypeScript strict + Tailwind 4 scaffold, ESLint.
- Design tokens, brand mark, metadata, UI primitives (button, input, dialog,
  dropdown, toast, badge, field, empty state).
- Prisma schema + initial migration (User, UserSettings, Session, Workflow, Run,
  NodeRun, Upload) and `.env.example`.
- Auth: scrypt hashing, DB sessions with rotating expiry, rate limiting, origin
  checks, zod validation, sign-up/sign-in/sign-out API, branded auth screens,
  `proxy.ts` route gate.
- Domain: graph types, node catalogue (input, llm, crop, template, response),
  typed ports, dynamic input/template handles.
- Graph: cycle-safe connection checks, validation, longest-path depth, scope
  resolution with boundary edges, deterministic auto-layout, serialisation.
- Engine: concurrent scheduler (per-node promise graph, no level barriers),
  concurrency cap, per-node timeout, abort/cancellation, skip propagation,
  recorder interface, typed events, SSE event bus, DB-backed run service with
  boundary input resolution and active-run registry.
- Executors: input, template ({{variables}}), response, crop (sharp), llm.
- AI: Gemini native REST + OpenAI-compatible (OpenAI/Ollama) with vision, safe
  error surfacing, provider resolution.
- Uploads: sharp validation/normalisation to WebP, disk storage, SSRF-filtered
  remote fetch, user-scoped file reads.
- Workflows: templates (3 real graphs), seed graph, CRUD service, duplicate.
- API so far: workflows CRUD, duplicate, workflow runs (list/start), recent runs,
  run detail, SSE stream, cancel, uploads.
- Tests: 49 passing (graph rules, scope, crop maths, format, validation, password,
  rate limit, scheduler concurrency/timeout/cancel/skip/seed, events order).
- Commits at this point: 16+ (incremental; target 60+).

## Pending

1. API: `/api/files/[name]`, `/api/ai/status`, `/api/settings`, `/api/account`
   (profile, password, delete).
2. App shell: responsive sidebar/topbar, user menu.
3. Landing page (`/`) — replace template page.
4. Dashboard: workflow cards with graph thumbnail, search, templates, import,
   create, rename/duplicate/delete, empty state, toasts.
5. Canvas: React Flow store, node components, node picker, top bar, autosave,
   run/cancel with SSE live status, history panel, keyboard shortcuts, layout
   button, export/import, responsive panels.
6. Runs page (global history) and Settings page.
7. Seed/demo script, README, docs, screenshots placeholder.
8. Full QA: typecheck, lint, tests, production build, manual HTTP smoke tests
   (sign-up, workflow CRUD, run+SSE, upload, crop, cancel), responsive check.
9. Final commit count audit, security scan, remote verification, approval ask.

## Known constraints

- Execution runs in-process: fine for a single Node server; serverless hosts need
  an external queue (documented in README).
- No AI key by default: LLM nodes fail with an actionable message; all other
  nodes and templates work offline.
