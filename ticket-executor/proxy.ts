import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE, userForToken } from "@/lib/auth";

// Auth gate (Next 16 renamed Middleware -> Proxy). Runs on every request the
// matcher below lets through: unauthenticated page requests redirect to /login,
// unauthenticated /api/* requests get a 401. The login/logout endpoints and the
// login page itself are always allowed so the gate can be passed.

// Paths reachable without a session.
// The manifest and the service worker are listed because iOS fetches both
// outside any page's session — the worker is re-fetched for update checks while
// the app is closed, and a redirect to /login there installs the login page as
// the service worker. Neither file contains anything a session protects.
const PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/register",
  "/api/auth/verify",
  "/api/auth/resend",
  "/manifest.webmanifest",
  "/sw.js",
]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  const user = await userForToken(request.cookies.get(AUTH_COOKIE)?.value);
  if (user) return NextResponse.next();

  // Unauthenticated API calls get a 401; everything else redirects to login.
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Cloned from `nextUrl` rather than built with `new URL(path, request.url)`:
  // NextURL re-applies the deployment's basePath on the way out, and the plain
  // URL does not — under `basePath: "/dagent"` the plain form sends every
  // unauthenticated page request to a `/login` that is a 404 there.
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Run on all paths except Next internals and static assets. API routes are
  // intentionally included so they are gated too.
  //
  // `"/"` is listed separately because the pattern below does not match it: Next
  // compiles a matcher through path-to-regexp, where `(...)` is a *parameter*
  // rather than a plain group, and the root has no segment to fill it. Measured,
  // not assumed — with only the pattern, `/settings` and `/projects` redirected
  // to the login page while `/` served the app shell to anyone who asked.
  //
  // It reads like a cosmetic omission and was not: the one page that had to
  // reach the login route was the one page that never did.
  matcher: ["/", "/((?!_next/static|_next/image|favicon.ico).*)"],
};
