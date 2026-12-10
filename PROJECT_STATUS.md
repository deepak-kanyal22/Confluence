# PROJECT STATUS — Confluence build

Last updated: 2026-12-10, after the UI, documentation, and QA pass.

## State

The independent implementation is feature-complete for a 0.1 release. All core
screens work against the real database, execution engine, and upload pipeline;
there are no placeholder buttons or fake data. Nothing has been pushed and the
destination remote has not been added.

- **Commits:** 66 on `main`, fresh history, authored by
  `deepak-kanyal22 <deepakkanyal7479@gmail.com>`.
- **Tests:** 104 passing across 13 files (`npx vitest run`).
- **Typecheck / lint / build:** clean (`npx tsc --noEmit`, `npm run lint`,
  `npm run build`).
- **Screenshots:** real captures in `docs/screenshots/`, regenerated with
  `npm run screenshots`.

## Decisions

- **Source licence:** the reference repository has no LICENSE file and no
  `license` field, so it is all rights reserved. **No source code was copied.**
  This project is an independent implementation of the same product concept
  (visual AI/image workflow canvas) with its own architecture, design system,
  naming, and code.
- **Local-first stack:** email+password auth (scrypt + DB sessions), SQLite via
  Prisma, an in-process concurrent DAG engine with SSE, sharp for image
  processing, and optional Gemini / OpenAI-compatible / Ollama providers.
- **History:** brand-new git repository with no inherited commits. No license is
  granted for this repository; the reference project is untouched.
- **Destination:** `https://github.com/deepak-kanyal22/Confluence.git` — verified
  empty and safe. **Do not push until the user approves.**

## Delivered

- Next.js 16 + TypeScript strict + Tailwind 4, ESLint, Vitest, CI workflow.
- Design system: tokens, logo, UI primitives, skeletons, toast, dialog, dropdown.
- Prisma schema, migration, idempotent demo seed (`npm run db:seed`).
- Auth: scrypt hashing, hashed DB sessions, rate limits, origin checks, zod
  validation, sign-up/sign-in/sign-out, password change, account deletion.
- Graph core: node catalogue, typed ports, dynamic handles, cycle-safe
  connections, validation, scopes, deterministic layout, previews.
- Engine: concurrent scheduler, timeouts, cancellation, skip propagation,
  persisted runs, orphan recovery, replaying SSE event bus.
- Executors: input, template, crop (sharp), LLM (Gemini/OpenAI-compatible/Ollama
  with vision), response; offline operation without a provider.
- Uploads: sharp validation, WebP normalisation, metadata stripping, SSRF filter,
  private per-account serving, storage usage in settings.
- Dashboard, canvas editor, runs history, settings, landing page, auth screens.
- API: workflows, runs, SSE, cancel, uploads, files, AI status, settings,
  account, health.
- Docs: README, API reference, architecture, security, deployment, contributing,
  changelog, security policy, and real screenshots.

## Verification log

Run against a production build on port 3200 with a freshly reset and seeded
database:

- sign-up, sign-out, sign-in, password change, account deletion;
- workflow create, rename, autosave, duplicate, delete, import/export;
- full run to `SUCCESS` with persisted node outputs;
- scoped run with boundary inputs from the latest successful node;
- SSE snapshot plus live node events;
- upload → crop → response run to `SUCCESS`; authenticated file serving;
- runs history, detail dialog, cursor pagination;
- settings PATCH, AI status, storage usage;
- unauthenticated redirect (307), cross-origin mutation rejected (403);
- security headers present; `/api/health` returns 200;
- responsive checks at 390×844 and 1440×900 with no horizontal overflow.

## Known constraints

- Execution runs in-process: correct for a single Node server; serverless hosts
  need an external queue (documented in `docs/deployment.md`).
- SQLite is the configured database; Prisma's schema can move to Postgres.
- No email verification, password reset, MFA, SSO, or workflow sharing yet.
- LLM nodes require a provider; without one they fail with an actionable message
  while every other node keeps working.

## Before publishing

1. Confirm `git status` is clean and `.env`, `.data`, and `prisma/*.db` are
   ignored.
2. Confirm the destination remote is still empty and belongs to the user.
3. Ask the user for explicit approval, then add the remote and push `main`.
4. Do not force-push and never touch the reference repository.
