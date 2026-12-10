import { NextResponse } from "next/server";
import { getSession, type SessionUser } from "@/lib/auth/session";

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function fail(
  status: number,
  message: string,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    details === undefined ? { error: message } : { error: message, details },
    { status },
  );
}

export type Authed = { ok: true; user: SessionUser };
export type Denied = { ok: false; response: NextResponse };

/** Authenticate a route handler. Returns a ready-to-return 401 on failure. */
export async function authenticate(): Promise<Authed | Denied> {
  const session = await getSession();
  if (!session) {
    return { ok: false, response: fail(401, "You need to sign in") };
  }
  return { ok: true, user: session.user };
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "local";
}

/**
 * Reject cross-site state-changing requests. Browsers always attach Origin to
 * cross-origin POST/PATCH/DELETE; non-browser clients (curl, tests) omit it and
 * are accepted, which is safe because the session cookie is SameSite=Lax.
 */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }

  const host = request.headers.get("host");
  if (host && originHost === host) return true;

  const configured = process.env.APP_URL;
  if (configured) {
    try {
      return originHost === new URL(configured).host;
    } catch {
      return false;
    }
  }
  return false;
}

export function guardMutation(request: Request): NextResponse | null {
  if (!sameOrigin(request)) return fail(403, "Cross-origin request rejected");
  return null;
}

export async function readJson(
  request: Request,
): Promise<{ ok: true; value: unknown } | { ok: false; response: NextResponse }> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 2 * 1024 * 1024) {
    return { ok: false, response: fail(413, "Request body is too large") };
  }
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return { ok: false, response: fail(400, "Expected a JSON body") };
  }
}

export function serverError(error: unknown, context: string): NextResponse {
  console.error(`[confluence] ${context}`, error);
  return fail(500, "Something went wrong. Please try again.");
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}
