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

There is no committed Dockerfile yet. A production image needs:

- a multi-stage build with `npm ci` and `npm run build`;
- `next.config.ts` set to `output: "standalone"`;
- `sharp` and Prisma native binaries built for the target platform;
- a volume for `prisma/` and `.data/`, and `DATABASE_URL` pointing into it;
- `AUTH_SECRET` and `APP_URL` supplied at runtime.

## Health checks

Point your orchestrator at `GET /api/health`. It returns 200 when SQLite answers
and 503 otherwise. The endpoint is public but exposes only status, uptime,
latency, and whether AI is configured.
