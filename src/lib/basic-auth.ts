import { createHash, timingSafeEqual } from "node:crypto";
import { verifyPassword } from "@/lib/auth/password";

/**
 * Optional app-level HTTP Basic Auth gate.
 *
 * Docker Compose deployments use Caddy's `basic_auth` instead. Platforms that
 * run the app container directly (Render, Fly, etc.) can enable this gate by
 * setting both APP_BASIC_AUTH_USER and APP_BASIC_AUTH_HASH (a scrypt hash from
 * `npm run auth:hash -- 'your-password'`). When neither variable is set the
 * gate is disabled.
 */

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 256;

// Successful verifications are cached briefly so every page/API request does
// not pay the scrypt cost. Keys include the configured credentials, so
// changing the password or username invalidates old entries immediately.
const verified = new Map<string, number>();

const ENCODED_HASH_PREFIX = "scrypt-b64:";

/**
 * Wrap a scrypt hash as an environment-safe token. Raw hashes contain `$`
 * separators, which dotenv expansion (used by `next start` for `.env` files)
 * would treat as variable references. Base64 output has no `$`.
 */
export function encodeBasicAuthHash(hash: string): string {
  return `${ENCODED_HASH_PREFIX}${Buffer.from(hash, "utf8").toString("base64")}`;
}

function decodeBasicAuthHash(value: string): string {
  if (!value.startsWith(ENCODED_HASH_PREFIX)) return value;
  const payload = value.slice(ENCODED_HASH_PREFIX.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) return "";
  return Buffer.from(payload, "base64").toString("utf8");
}

export type BasicAuthConfig = { user: string; hash: string };

export function basicAuthConfig(): BasicAuthConfig | null {
  const user = process.env.APP_BASIC_AUTH_USER?.trim() ?? "";
  const hash = process.env.APP_BASIC_AUTH_HASH?.trim() ?? "";
  if (!user && !hash) return null;
  // Partial configuration fails closed: the gate stays active and rejects
  // every request until both values are supplied.
  return { user, hash };
}

export function parseBasicAuthorization(
  header: string | null | undefined,
): { user: string; password: string } | null {
  if (!header || header.length > 4096) return null;
  const match = /^Basic\s+([A-Za-z0-9+/]+={0,2})$/i.exec(header.trim());
  if (!match) return null;

  let decoded: string;
  try {
    decoded = Buffer.from(match[1], "base64").toString("utf8");
  } catch {
    return null;
  }
  const separator = decoded.indexOf(":");
  if (separator < 0) return null;

  return {
    user: decoded.slice(0, separator),
    password: decoded.slice(separator + 1),
  };
}

function constantTimeEqualText(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

function cacheKey(config: BasicAuthConfig, header: string): string {
  return createHash("sha256")
    .update(`${config.user}\0${config.hash}\0${header}`)
    .digest("hex");
}

function remember(key: string, now: number): void {
  if (verified.size >= CACHE_MAX_ENTRIES) {
    const oldest = verified.keys().next().value;
    if (oldest !== undefined) verified.delete(oldest);
  }
  verified.set(key, now + CACHE_TTL_MS);
}

/**
 * Returns true when the gate is disabled or the Authorization header carries
 * the configured operator credentials.
 */
export async function isBasicAuthAuthorized(
  header: string | null | undefined,
  now = Date.now(),
): Promise<boolean> {
  const config = basicAuthConfig();
  if (!config) return true;
  if (!config.user || !config.hash) return false;
  if (!header) return false;

  const key = cacheKey(config, header);
  const cachedUntil = verified.get(key);
  if (cachedUntil !== undefined) {
    if (cachedUntil > now) return true;
    verified.delete(key);
  }

  const credentials = parseBasicAuthorization(header);
  if (!credentials) return false;
  if (!constantTimeEqualText(credentials.user, config.user)) return false;

  const ok = await verifyPassword(
    decodeBasicAuthHash(config.hash),
    credentials.password,
  );
  if (ok) remember(key, now);
  return ok;
}

/** Test helper. */
export function resetBasicAuthCache(): void {
  verified.clear();
}
