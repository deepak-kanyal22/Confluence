# Changelog

All notable changes to this project are documented here. The project follows a
lightweight version of [Keep a Changelog](https://keepachangelog.com/).

## [0.1.0] — 2026-12-10

Initial release of the independent Confluence implementation.

### Added

- Email/password authentication with scrypt hashing, database-backed sessions,
  rate limiting, and same-origin mutation checks.
- Landing page with a live canvas illustration, node library, provider overview,
  and an adaptive call to action.
- Workflow dashboard with graph thumbnails, search, rename, duplicate, JSON
  export/import, deletion, and three runnable starter templates.
- Visual editor on React Flow: typed handles, dynamic input/template ports, node
  picker, inspector, debounced autosave, flush-on-exit, auto-layout, minimap,
  responsive panels, and keyboard shortcuts.
- Scoped execution: full graph, selected nodes, and boundary inputs resolved from
  stored values or the latest successful node output.
- Concurrent DAG scheduler with a concurrency cap, per-node timeout,
  cancellation, upstream-failure skip propagation, and orphaned-run recovery.
- Real-time node status, inputs, outputs, errors, and durations via server-sent
  events with snapshot replay and heartbeats.
- Cross-workflow run history with status/text filters, live refresh, and a
  per-node result dialog.
- Node executors: inputs, template interpolation, local sharp crop, Gemini or
  OpenAI-compatible LLM chat with vision, and response collection.
- Image uploads validated and normalised to WebP with metadata stripping, private
  per-account serving, SSRF filtering, and storage usage in settings.
- Settings for profile, password, AI defaults, storage usage, and password-
  confirmed account deletion.
- Demo seed command, health probe, manifest/robots/sitemap, branded 404 and error
  boundary, loading skeletons, and reproducible Playwright screenshots.
- Hardening response headers (CSP frame-ancestors, nosniff, referrer and
  permissions policy).
- Cursor pagination for cross-workflow run history.
- Keyboard shortcut reference (`?`) and copy-to-clipboard for run outputs.
- 104 unit tests, typecheck, lint, and a production build gate.

### Security

- No credentials are committed; `.env`, `.data`, and SQLite files are ignored.
- Runs execute the persisted graph rather than browser-supplied JSON.
- Uploads are decoded by sharp and served only to their owner.
- AI keys stay server-side; provider status exposes configuration state only.

### Fixed

- The SSE handler could mark a run that finished during its initial read as
  interrupted; it now claims the row atomically before doing so.
- React Flow default node styles no longer override the protected input node.
- Freshly opened workflows stay "Saved" instead of saving on measurement.
- Secondary editor actions no longer crowd the workflow name on phones.

### Known limitations

- Execution is in-process and assumes a single Node server.
- SQLite is the only configured database.
- No email verification, password reset, MFA, or workflow sharing yet.
