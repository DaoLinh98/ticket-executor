import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { claimLegacyRows, startSession } from "@/lib/auth";
import {
  DUMMY_HASH,
  clientIp,
  normalizeEmail,
  normalizeUsername,
  rateLimit,
  verifyPassword,
} from "@/lib/authCore";

export const dynamic = "force-dynamic";

// A correct password on an account that cannot sign in yet gets a `code` the
// login page turns into guidance (resend the link / wait for approval).
const BLOCKED: Record<string, { code: string; error: string }> = {
  unverified: { code: "unverified", error: "Verify your email first — check your inbox for the link" },
  pending: { code: "pending", error: "Your account is waiting for admin approval" },
  rejected: { code: "rejected", error: "Your account was not approved" },
};

// POST /api/auth/login — Body: { identifier, password, remember? } where
// identifier is the username or the email. Never echoes the password.
export async function POST(req: Request) {
  let body: { identifier?: unknown; password?: unknown; remember?: unknown };
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const remember = body.remember === true;

  if (!rateLimit(`login:${clientIp(req)}:${identifier.toLowerCase()}`, 10, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 });
  }

  const user = identifier
    ? await prisma.user.findFirst({
        where: { OR: [{ email: normalizeEmail(identifier) }, { username: normalizeUsername(identifier) }] },
      })
    : null;
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    return NextResponse.json({ error: "Incorrect username/email or password" }, { status: 401 });
  }

  const blocked = BLOCKED[user.status];
  if (blocked) return NextResponse.json(blocked, { status: 403 });

  const res = NextResponse.json({ ok: true });
  await startSession(res, user.id, remember);
  if (user.role === "admin") await claimLegacyRows(user.id);
  return res;
}
