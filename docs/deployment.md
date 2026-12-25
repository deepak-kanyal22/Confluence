# Deployment notes

Confluence is a standard Next.js 16 application with native dependencies
(`sharp`, Prisma's SQLite engine). It runs on any host with Node.js 20.9+ and a
writable directory.

## Single-server checklist

1. Provision Node.js 20.9+ and a persistent disk.
2. Clone/copy the repository and run `npm ci`.
3. Create `.env` from `.env.example` with:
   - `DATABASE_URL="file:./dev.db"` (relative to `prisma/`);
   - a real `AUTH_SECRET` (`openssl rand -base64 32`);
   - `APP_URL="https://your.domain"`;
   - optional provider keys.
4. Run `npx prisma migrate deploy`.
5. Run `npm run build`.
6. Start `npm start` behind a reverse proxy that terminates TLS.

The proxy must preserve the `Host` header (used by same-origin checks), forward
`X-Forwarded-For` for rate limiting, and allow long-lived responses on
`/api/runs/*/events` (disable response buffering for that path).

Example nginx location:

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header Connection "";
  proxy_buffering off;
}
```

## Process management

A single long-lived process is required because runs and SSE subscribers live in
memory. Use a supervisor such as systemd:

```ini
[Unit]
Description=Confluence
After=network.target

[Service]
WorkingDirectory=/srv/confluence
EnvironmentFile=/srv/confluence/.env
ExecStart=/usr/bin/npm start
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Do **not** run multiple replicas against the same SQLite file. If you need
horizontal scaling, move execution to a queue-backed worker, replace the in-memory
event bus with a shared broker, move uploads to object storage, and use Postgres.

## Backups

Back up these two paths together:

- `prisma/dev.db` (or the file referenced by `DATABASE_URL`);
- `.data/uploads` (or `DATA_DIR`).

Stop the process or use SQLite's online backup API before copying the database. A
workflow's graph references upload URLs, so a database restored without its
uploads will show broken images.

## Graceful restarts

Runs are in-process. Restarting the server aborts active runs; the run service
detects runs left `RUNNING` at startup and marks them failed. Warn users before a
deploy or drain active runs through the runs page.

## Docker

The repository includes a production `Dockerfile`, `docker-compose.yml`, and
`deploy/Caddyfile` for a single-server deployment with persistent storage,
automatic HTTPS, and an HTTP Basic Auth gate (Caddy's `basic_auth`) in front of
every route. They keep the app as one long-lived process and store SQLite and
uploads on a Docker volume:

- `DATABASE_URL=file:/data/confluence.db`
- `DATA_DIR=/data/uploads`
- build-time `APP_URL` (baked into `robots.txt` / `sitemap.xml`; rebuild if the
  domain changes);
- runtime `AUTH_SECRET`, `DOMAIN`, `APP_URL`, `BASIC_AUTH_USER`,
  `BASIC_AUTH_HASH` (bcrypt hash from `caddy hash-password`, not plaintext),
  and optional AI variables.

See [deployment-oci.md](deployment-oci.md) for the complete Oracle Cloud Always
Free walkthrough, including firewall rules, backups, updates, and security notes.
The image is built for the host architecture because `sharp` and Prisma ship
native binaries.

## Render (Docker)

The repository ships a multi-stage `Dockerfile` that builds and runs Confluence
as one long-lived process with Prisma migrations applied on startup
(`deploy/docker-entrypoint.sh`). The current live demo is hosted on **Render
Free** with these settings:

- **Service type:** Web Service → Existing Image / Dockerfile, **single instance**
  (never scale to multiple replicas — runs, SSE subscribers, and the SQLite file
  are per-instance).
- **Repository:** public Git repo, branch `main`, **Dockerfile Path**
  `./Dockerfile`. Public-repo services do not auto-deploy; after pushing code,
  click **Manual Deploy → Deploy latest commit** in Render.
- **Health Check Path:** leave **blank**. `/api/health` sits behind the app-level
  Basic Auth gate and returns 401 without credentials, so a path check would
  fail; Render's default TCP check works.
- **Environment variables** (never commit these; never place the plaintext Basic
  Auth password in Render):

  | Variable | Value |
  | --- | --- |
  | `APP_URL` | `https://<service>.onrender.com` — baked into `robots.txt` / `sitemap.xml` at build time; rebuild if the URL changes |
  | `PORT` | `10000` |
  | `AUTH_SECRET` | 32+ random bytes (`openssl rand -base64 32`) |
  | `DATABASE_URL` | `file:/data/confluence.db` |
  | `DATA_DIR` | `/data` (the app appends `/uploads` itself) |
  | `AI_PROVIDER` | `gemini` (or `openai` / `ollama` / `none`) |
  | `GEMINI_API_KEY` | provider key, runtime only |
  | `GEMINI_MODEL` | e.g. `gemini-3.5-flash-lite` |
  | `MAX_UPLOAD_MB` | optional, default `10` |
  | `APP_BASIC_AUTH_USER` | operator username for the built-in gate |
  | `APP_BASIC_AUTH_HASH` | `scrypt-b64:...` hash from `npm run auth:hash -- '<password>'` |

- **Build args:** the `Dockerfile` declares only `ARG APP_URL`; provider keys and
  secrets are runtime environment variables and are not embedded in image layers.
  The build stage installs `openssl` and `ca-certificates` so Prisma detects the
  correct engine for the Debian Bookworm runtime.
- **Image:** `node:20-bookworm-slim` at runtime, with `sharp` and Prisma engines
  installed by `npm ci` and `prisma generate`. The first build may print harmless
  npm peer-dependency warnings (ESLint 10 vs. `eslint-config-next` plugins) and a
  Prisma deprecation notice for `package.json#prisma`.

### Render Free storage caveat

Render Free has **no persistent disk**. The `/data` directory (SQLite database
and uploads) is **ephemeral** and is wiped whenever the instance:

- sleeps after ~15 minutes without traffic (the next request cold-starts in
  roughly 30–60 seconds with an empty database),
- is restarted with **Restart service**, or
- is replaced by a **Manual Deploy** or Render maintenance.

Environment variables and the Basic Auth gate persist; user accounts, workflows,
runs, and uploads do not, so users must sign up again after a reset. For durable
storage, attach a persistent disk to a paid Render instance (mounted at `/data`)
or move SQLite/uploads to external managed storage. Keep Basic Auth enabled
whenever provider keys are configured, since signup is open.

## HTTP Basic Auth gate

The Docker Compose stack puts Caddy's `basic_auth` in front of every route
(`BASIC_AUTH_USER` + bcrypt `BASIC_AUTH_HASH`).

Platforms that run the app container directly without Caddy (for example
Render) can enable the built-in app-level gate instead. Set both:

- `APP_BASIC_AUTH_USER` — operator username;
- `APP_BASIC_AUTH_HASH` — an environment-safe scrypt hash (`scrypt-b64:...`)
  generated locally with `npm run auth:hash -- 'YourStrongPassword'` (never
  store the plaintext password in the environment; the encoded form avoids
  dotenv expanding the `$` characters in a raw hash).

When configured, every routed request (pages, APIs, uploads, and `/api/health`)
requires the browser/curl Basic Auth login. Hashed Next.js build assets under
`/_next/static` and `/_next/image` are skipped so page loads do not pay the
password-verification cost per asset; successful logins are cached in memory
for five minutes. If only one of the two variables is set, the gate fails
closed (every request is rejected) and the site stays locked until both are
provided. Leave both unset to disable the gate (default for local development
and the Oracle/Caddy deployment).

## Protecting API keys

- Store provider credentials only in server-side environment variables: `.env`
  on a VM (`chmod 600`, never committed) or the hosting platform's secret/env
  dashboard. Never paste a real key into `.env.example`, docs, or chat.
- Do not add a `NEXT_PUBLIC_` prefix to provider keys; that would inline them
  into the browser bundle. Client-visible responses expose only provider IDs,
  models, and a `configured` boolean.
- `.env` / `.env.*` are gitignored and excluded from the Docker build context
  (`.dockerignore`). The Dockerfile declares only `ARG APP_URL`, so provider
  keys are runtime-only and are not embedded in image layers — including on
  Render, which otherwise passes env vars as Docker build arguments.
- Provider error text is redacted against the configured key before it is
  stored in a run or returned to the UI, in case an upstream API echoes a
  credential in an error body.
- Use dedicated keys with spending/quota caps rather than personal keys, and
  rotate them if they are ever exposed. Keep the Basic Auth gate enabled
  whenever keys are configured: signup is open, so an ungated URL lets anyone
  spend your quota.

## Health checks

Point your orchestrator at `GET /api/health`. It returns 200 when SQLite answers
and 503 otherwise. Externally the endpoint sits behind the chosen Basic Auth
gate (Caddy on Oracle, app-level elsewhere); when reachable it exposes only
status, uptime, latency, and whether AI is configured. Render's default TCP
health check works without exempting this path from the app-level gate.
