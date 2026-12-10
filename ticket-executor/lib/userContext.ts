// Who a piece of work belongs to. Every per-user table is filtered by this in
// `lib/prisma.ts`, so a route, a scheduler tick or a run never has to pass a
// user id down by hand — it runs inside `withUser()` and the data layer reads it.
//
// Request handlers need nothing: `lib/prisma.ts` falls back to the session
// cookie. Anything that outlives a request (a run's drive loop, the scheduler,
// an SSE poll) must name its user explicitly with `withUser()`.
//
// Kept on `globalThis`: Next bundles instrumentation and each route separately,
// and one store per bundle would hide a context set in another.

import { AsyncLocalStorage } from "node:async_hooks";

export type UserContext = { userId: string } | { all: true };

const g = globalThis as unknown as { __teUserContext?: AsyncLocalStorage<UserContext> };
export const userContext = (g.__teUserContext ??= new AsyncLocalStorage<UserContext>());

/** Run `fn` as one user: every per-user read and write inside it is that user's. */
export function withUser<T>(userId: string, fn: () => T): T {
  return userContext.run({ userId }, fn);
}

/**
 * Run `fn` across all users. For code that really spans accounts — boot-time
 * orphan reconciliation, listing who has work — never for serving a request.
 */
export function withAllUsers<T>(fn: () => T): T {
  return userContext.run({ all: true }, fn);
}
