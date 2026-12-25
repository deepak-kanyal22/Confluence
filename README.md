# Confluence

A local-first visual builder for AI and image pipelines. Wire typed nodes onto a
canvas, run the graph, and watch every node's inputs, output, and timing stream
back in real time.

Confluence is self-hosted and provider-agnostic. It works without any AI
credentials — image cropping, templating, and data routing run fully offline —
and adds language-model nodes when you configure Gemini, an OpenAI-compatible
endpoint, or Ollama.

![Confluence landing page](docs/screenshots/landing.png)

## Live demo

**<https://confluence-create.onrender.com>** — deployed on Render Free (Docker).

The live site is protected by an operator-level HTTP Basic Auth gate; the
credentials are shared privately and are not stored in this repository. After
passing the gate, create your own account with **Sign up**.

Render Free notes: the instance sleeps after ~15 minutes of inactivity (the
first visit takes about a minute to wake), and its `/data` disk is ephemeral —
accounts, workflows, runs, and uploads reset on sleep, restart, or redeploy.
Source changes are deployed manually; the repository does not auto-deploy.

## Highlights

- **Visual canvas** built on React Flow with typed handles, dynamic input and
  template ports, snap-to-grid, auto-layout, and keyboard shortcuts.
- **Real execution** — a concurrent DAG scheduler starts each node as soon as its
  inputs are ready, with a concurrency cap, per-node timeout, cancellation, and
  skip-on-upstream-failure.
- **Live results over SSE** — node status, inputs, outputs, errors, and durations
  stream into the editor while the run is in flight.
- **Runs you can inspect later** — every run and node execution is persisted,
  with a cross-workflow history page and per-node result drill-down.
- **Local image processing** — uploads are decoded and validated by sharp,
  re-encoded to WebP, stripped of metadata, and served privately per account.
  The crop node writes new WebP files without leaving the process.
- **No vendor lock-in** — SQLite + Prisma, email/password auth with hashed
  database sessions, and an `AI_PROVIDER` switch for Gemini, OpenAI-compatible
  APIs, or Ollama. No Clerk, Neon, Trigger.dev, Transloadit, or Gemini SDK
  dependency.
- **Works offline** — a fresh install with no AI key can create and run
  input → template → response and image-crop graphs.

## Screenshots

| Dashboard | Workflow editor |
| --- | --- |
| ![Workflow cards](docs/screenshots/dashboard.png) | ![Node canvas](docs/screenshots/editor.png) |

| Live run results | Run history |
| --- | --- |
| ![Streamed node outputs](docs/screenshots/editor-run.png) | ![Cross-workflow run history](docs/screenshots/runs.png) |

| Settings | Sign in |
| --- | --- |
| ![Account, AI, and storage settings](docs/screenshots/settings.png) | ![Sign-in screen](docs/screenshots/sign-in.png) |

Regenerate them with `npm run screenshots` against a running instance.

## Quick start

Requirements: **Node.js 20.9+**, npm, and a writable working directory.

```bash
git clone https://github.com/deepak-kanyal22/Confluence.git
cd Confluence
npm install

cp .env.example .env
# Generate a real secret for AUTH_SECRET:
openssl rand -base64 32
```

Set `AUTH_SECRET` in `.env`, then:

```bash
npm run db:migrate     # create prisma/dev.db
npm run db:seed        # optional: demo account + starter workflows
npm run dev
```

Open <http://localhost:3000>.

The seed command creates `demo@confluence.local` / `confluence-demo` (override
with `DEMO_EMAIL` and `DEMO_PASSWORD`) and four runnable workflows. You can also
sign up with any email address.

### Production build

```bash
npm run build
npm start
```

Execution is **in-process**. Run a single Node server (or a single instance with
durable storage). Serverless platforms that freeze or replicate functions need
an external queue and a shared uploads volume — see
[deployment notes](docs/deployment.md) and the
[Oracle Cloud Always Free guide](docs/deployment-oci.md).

## Environment

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | SQLite URL, default `file:./dev.db` |
| `AUTH_SECRET` | yes in production | 32+ random bytes for auth; development falls back to an ephemeral secret |
| `APP_URL` | recommended | Public origin used for metadata, robots, and origin checks |
| `MAX_UPLOAD_MB` | no | Per-file upload limit, capped at 25 MB (default 10) |
| `DATA_DIR` | no | Upload root (default `.data`) |
| `AI_PROVIDER` | no | `auto`, `gemini`, `openai`, `ollama`, or `none` |
| `GEMINI_API_KEY` | no | Enables Gemini |
| `GEMINI_MODEL` | no | Default `gemini-3.5-flash-lite` |
| `OPENAI_API_KEY` | no | Enables any OpenAI-compatible endpoint |
| `OPENAI_BASE_URL` | no | Default `https://api.openai.com/v1` |
| `OPENAI_MODEL` | no | Default `gpt-4o-mini` |
| `OLLAMA_BASE_URL` | no | Opt in to Ollama, e.g. `http://localhost:11434/v1` |
| `OLLAMA_MODEL` | no | Default `llama3.2` |
| `APP_BASIC_AUTH_USER` | no | App-level HTTP Basic Auth username (platforms without Caddy) |
| `APP_BASIC_AUTH_HASH` | no | Environment-safe scrypt hash from `npm run auth:hash -- 'password'`; set with the user to enable the gate |

`AI_PROVIDER=auto` picks the first configured provider in the order Gemini →
OpenAI-compatible → Ollama. A node-level provider always wins. The default
provider and model saved on the settings page are used by nodes set to `auto`.

Without a provider, LLM nodes fail with an actionable message; image, template,
input, and response nodes continue to work.

## Node reference

| Node | Inputs | Outputs | Notes |
| --- | --- | --- | --- |
| **Inputs** | — | one per field (text/image) | Protected single instance; values seed a run |
| **Template** | one per `{{variable}}` | text | Missing variables fall back to static values |
| **Crop image** | image | image | Percentage bounds, processed by sharp |
| **LLM** | prompt, system, images | response | Gemini native or OpenAI-compatible chat |
| **Response** | any | — | Protected; collects the final result |

Connections are type-checked (`text`, `image`, `any`), cycle-safe, and limited to
one incoming value per non-multiple handle. Structural edits (renaming a
variable, removing a field) prune connections whose handles disappeared.

## Architecture

```text
src/app                  Next.js App Router pages and route handlers
src/components           Landing, shell, workflow canvas, runs, settings, UI
src/lib/auth             scrypt hashing, DB sessions, rate limiting
src/lib/graph            validation, cycle checks, scopes, layout, preview
src/lib/engine           scheduler, SSE event bus, run orchestration
src/lib/nodes            node catalogue, dynamic ports, executors
src/lib/ai               provider chat adapters
src/lib/uploads          sharp validation, storage, SSRF-filtered reads
prisma                   schema, migration, demo seed
```

A run resolves the **persisted graph** (never a client-supplied graph), validates
it, resolves the requested scope, and seeds boundary inputs from stored values or
the latest successful node. The scheduler then executes each node as a promise,
emitting typed events that are persisted by a recorder and published to an SSE
bus. See [architecture](docs/architecture.md) and [security](docs/security.md) for
the full design.

## API

All endpoints return JSON, require the session cookie, and reject cross-origin
mutations. A summary lives in [docs/api.md](docs/api.md).

## Quality gates

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The test suite covers graph rules, scope resolution, scheduler concurrency,
timeouts, cancellation, skip propagation, event ordering, validation, password
hashing, rate limiting, layout, previews, dynamic ports, and formatting.

## Project status and roadmap

Implemented: auth, landing page, dashboard, canvas editor, live run streaming,
run history, settings, uploads, seed data, health probe, and the full API.

Planned improvements:

- Multi-user collaboration and workflow sharing.
- External queue for horizontally scaled execution.
- More nodes (resize, background removal, HTTP, conditional branch, loop).
- Run comparison/diff and saved evaluations.
- Provider streaming in the UI and token/cost accounting.
- S3-compatible object storage for uploads.
- Import/export of a workflow pack and version history.

See [CHANGELOG.md](CHANGELOG.md) for the development history.
