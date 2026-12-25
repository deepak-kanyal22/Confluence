import { NextResponse, type NextRequest } from "next/server";
import { basicAuthConfig, isBasicAuthAuthorized } from "@/lib/basic-auth";

const PROTECTED = ["/dashboard", "/workflows", "/runs", "/settings"];

/**
 * Request gate. When APP_BASIC_AUTH_USER/APP_BASIC_AUTH_HASH are configured,
 * every route (pages and APIs) requires HTTP Basic Auth before anything else
 * runs. Otherwise it only checks that a session cookie exists for protected
 * page routes — the cookie's validity, expiry and ownership are verified
 * server-side in every page and route handler, so this remains a fast UX
 * redirect.
 *
 * Auth pages are never redirected here from a cookie alone: a cookie may be
 * stale (e.g. after a database reset on an ephemeral deploy), and bouncing
 * /sign-in -> /dashboard -> /sign-in would loop. The auth pages validate the
 * session themselves and redirect signed-in users to the dashboard.
 */
export default async function proxy(request: NextRequest) {
  if (
    basicAuthConfig() &&
    !(await isBasicAuthAuthorized(request.headers.get("authorization")))
  ) {
    return new NextResponse("Authentication required.\n", {
      status: 401,
      headers: {
        "WWW-Authenticate": 'Basic realm="Confluence", charset="UTF-8"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const { pathname, search } = request.nextUrl;
  const hasCookie = request.cookies.has("confluence_session");

  const isProtected = PROTECTED.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  if (!hasCookie && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Route pages, APIs, uploads, health, and metadata through the gate.
    // Hashed build assets contain no user data and are skipped to avoid a
    // scrypt/cache lookup on every chunk request.
    "/((?!_next/static|_next/image|_next/webpack-hmr).*)",
  ],
};
