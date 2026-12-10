# Security model

Confluence is designed for a self-hosted, single-tenant instance. This page lists
the controls that are implemented and the boundaries you should understand before
exposing it to the internet.

## Authentication

- Passwords are hashed with **scrypt** (`N=32768, r=8, p=1`, 16-byte random salt,
  64-byte key) and compared in constant time. Hashes are self-describing so the
  parameters can be raised without invalidating existing users.
- Password policy is length-based (minimum 10 characters, maximum 200) following
  NIST SP 800-63B rather than composition rules.
- Sessions are database rows. The cookie contains a random 256-bit token; only its
  SHA-256 hash is stored, so a database dump cannot be replayed as a session.
- Cookies are `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` in production,
  with a 30-day expiry that rolls forward for active users.
- Changing a password deletes every other session for that user. Deleting an
  account destroys all sessions.
- Sign-in, sign-up, password changes, and uploads are rate limited in memory.
  Limits are per-process; a multi-replica deployment needs a shared limiter.

## Response headers

Every response from `next.config.ts` carries:

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `frame-ancestors 'none'; base-uri 'self'; form-action 'self'` |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | camera, microphone, geolocation, and payment disabled |
| `Cross-Origin-Opener-Policy` | `same-origin` |

The CSP intentionally does not restrict scripts or styles: Next.js injects inline
bootstrap markup. It blocks framing, base-tag hijacking, and cross-origin form
submission, which are the relevant risks for this app.

## Request protection

- Every JSON mutation requires a same-origin `Origin` header. Non-browser clients
  that omit `Origin` are allowed because the session cookie is `SameSite=Lax`.
- All request bodies are parsed with zod schemas. Graphs are capped at 150 nodes
  and 500 edges; labels and text fields have explicit length limits.
- JSON bodies over 2 MB are rejected before parsing.
- Route handlers resolve the resource with both its id **and** the authenticated
  user id, so another account's id returns 404 rather than leaking existence.
- Runs execute the persisted graph, never a graph supplied by the browser.

## Uploads

- The upload route accepts images only, with a 25 MB request cap and a configurable
  per-file image limit (`MAX_UPLOAD_MB`, capped at 25 MB).
- sharp decodes every file with `failOn: "error"` and a 40-megapixel limit. The
  decoded image is re-encoded to WebP, which rejects malformed input, applies EXIF
  rotation, and strips metadata including GPS.
- Filenames are random UUIDs; the storage helper only accepts the exact
  `uuid.webp` pattern.
- Files are served through an authenticated route that checks ownership. Responses
  set `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`, and private
  immutable caching.
- Remote image URLs are fetched with a 20-second timeout, a 15 MB cap, and an SSRF
  filter for loopback, private IPv4 ranges, link-local, IPv6 loopback, and
  `.internal`/`.localhost` names. Redirects are followed by the platform fetch; do
  not expose the app to untrusted users if you need a stricter egress policy.
- Uploads are written under `.data/uploads` (configurable via `DATA_DIR`), which is
  ignored by git. Account deletion unlinks every file before removing the user.

## AI providers

- Provider keys are read from the server environment and never sent to the
  browser. `/api/ai/status` reports only whether a provider is configured and its
  public model name.
- LLM prompts are sent only to the provider selected for that node (or the saved
  default when the node is set to `auto`). No prompt data is sent anywhere when no
  provider is configured.
- Provider errors are surfaced as actionable node errors. Secrets are not included
  in error messages.

## Secrets and repository hygiene

- `.env`, `.env.*`, `.data/`, SQLite files, and build output are git-ignored;
  only `.env.example` is committed.
- No key, token, or password is committed. `AUTH_SECRET` must be at least 32
  characters in production; development generates an ephemeral secret.
- The app intentionally has no analytics, telemetry, or third-party scripts.

## Out of scope

- Multi-tenant isolation inside one instance (all users are separate, but they
  share the process and the uploads volume).
- Email verification, password reset email, MFA, and SSO.
- Content moderation of prompts or generated output.
- Durable audit logs.
- Protection against a malicious operator with filesystem access.

If you deploy publicly, terminate TLS at a reverse proxy, set a strong
`AUTH_SECRET`, keep Node and dependencies patched, and back up `prisma/dev.db` and
the uploads directory together.
