// Account sessions. A login creates a `Session` row and hands the browser the
// raw token in an httpOnly cookie; only the token's hash is stored. Used by the
// Proxy and by Route Handlers, both Node runtime, so it may use Prisma.

import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken, newToken } from "@/lib/authCore";
import { sendMail } from "@/lib/mailer";
import { withAllUsers } from "@/lib/userContext";

export const AUTH_COOKIE = "te_session";
export const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const SHORT_SESSION_MS = 1000 * 60 * 60 * 24; // without "remember me": 1 day, cookie dies with the browser

export type SessionUser = { id: string; email: string; username: string; role: string };

// Creates the session and sets the cookie on `res`.
export async function startSession(res: NextResponse, userId: string, remember: boolean): Promise<void> {
  const token = newToken();
  const ttlMs = remember ? REMEMBER_MAX_AGE * 1000 : SHORT_SESSION_MS;
  await prisma.session.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs) },
  });
  res.cookies.set({
    name: AUTH_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    ...(remember ? { maxAge: REMEMBER_MAX_AGE } : {}),
  });
}

// A scoped query resolves its user from the cookie, so one page load would look the session up
// dozens of times. Memoised per token for a few seconds — never across tokens.
const TOKEN_MEMO_MS = 5_000;
const tokenMemo = new Map<string, { user: SessionUser | null; until: number }>();

export async function endSession(token: string | undefined): Promise<void> {
  if (token) tokenMemo.delete(token);
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

// The signed-in, active user behind a cookie value — null for anything else.
export async function userForToken(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token) return null;
  const hit = tokenMemo.get(token);
  if (hit && hit.until > Date.now()) return hit.user;
  const user = await lookupUser(token);
  if (tokenMemo.size > 500) tokenMemo.clear();
  tokenMemo.set(token, { user, until: Date.now() + TOKEN_MEMO_MS });
  return user;
}

async function lookupUser(token: string): Promise<SessionUser | null> {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }
  if (session.user.status !== "active") return null;
  const { id, email, username, role } = session.user;
  return { id, email, username, role };
}

// For Server Components and Route Handlers.
export async function currentUser(): Promise<SessionUser | null> {
  return userForToken((await cookies()).get(AUTH_COOKIE)?.value);
}

const VERIFY_TTL_MS = 1000 * 60 * 60 * 24;

// Origin the emailed links point at: APP_BASE_URL when set (needed behind a
// tunnel/proxy, where the request's own origin is the internal one).
export function appOrigin(req: Request): string {
  return (process.env.APP_BASE_URL || new URL(req.url).origin).replace(/\/+$/, "");
}

// Replaces any outstanding verification token with a fresh one and emails the link.
export async function sendVerificationEmail(user: { id: string; email: string }, origin: string): Promise<void> {
  const token = newToken();
  await prisma.$transaction([
    prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } }),
    prisma.emailVerificationToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + VERIFY_TTL_MS) },
    }),
  ]);
  await sendMail(
    user.email,
    "Verify your D-Agent account",
    `Confirm your email to finish creating your D-Agent account:\n\n${origin}/api/auth/verify?token=${token}\n\nThe link is valid for 24 hours. If you did not sign up, ignore this email.`,
  );
}

// Rows written before accounts existed carry no owner (`userId` ""). The first
// admin to sign in takes them over, so the work already in the database is not
// stranded. Safe to repeat; a table where the admin already has a clashing row
// (a unique key) keeps the unowned one untouched.
export async function claimLegacyRows(userId: string): Promise<void> {
  const own = { where: { userId: "" }, data: { userId } };
  const claims = [
    () => prisma.setting.updateMany(own),
    () => prisma.providerCredential.updateMany(own),
    () => prisma.claudeCredential.updateMany(own),
    () => prisma.savedOption.updateMany(own),
    () => prisma.rootRepoProjectMap.updateMany(own),
    () => prisma.ticketPullRequest.updateMany(own),
    () => prisma.sprintPlan.updateMany(own),
    () => prisma.automationEvent.updateMany(own),
    () => prisma.pushSubscription.updateMany(own),
    () => prisma.pushDelivery.updateMany(own),
    () => prisma.notificationRead.updateMany(own),
    () => prisma.reportDraft.updateMany(own),
    () => prisma.notificationHistory.updateMany(own),
    () => prisma.qaCase.updateMany(own),
    () => prisma.dagentRun.updateMany(own),
  ];
  await withAllUsers(async () => {
    for (const claim of claims) await claim().catch(() => {});
  });
}
