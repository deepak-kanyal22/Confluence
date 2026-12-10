import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/workflows", "/runs", "/settings"];
const AUTH_PAGES = ["/sign-in", "/sign-up"];

/**
 * Edge-level route gate. It only checks that a session cookie exists — the
 * cookie's validity, expiry and ownership are verified server-side in every
 * page and route handler, so this remains a fast UX redirect.
 */
export default function proxy(request: NextRequest) {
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

  if (hasCookie && AUTH_PAGES.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|css|js|woff2?)$).*)",
  ],
};
