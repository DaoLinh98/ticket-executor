import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { appOrigin, sendVerificationEmail } from "@/lib/auth";
import {
  clientIp,
  hashPassword,
  normalizeEmail,
  normalizeUsername,
  rateLimit,
  validateRegistration,
} from "@/lib/authCore";

export const dynamic = "force-dynamic";

// POST /api/auth/register — create an unverified account and email the link.
// Body: { email, username, password }.
export async function POST(req: Request) {
  if (!rateLimit(`register:${clientIp(req)}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many sign-up attempts. Try again later." }, { status: 429 });
  }
  let body: { email?: unknown; username?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const input = {
    email: typeof body.email === "string" ? body.email : "",
    username: typeof body.username === "string" ? body.username : "",
    password: typeof body.password === "string" ? body.password : "",
  };
  const problem = validateRegistration(input);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  const email = normalizeEmail(input.email);
  const username = normalizeUsername(input.username);
  const taken = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
    select: { email: true },
  });
  if (taken) {
    return NextResponse.json(
      { error: taken.email === email ? "That email is already registered" : "That username is taken" },
      { status: 409 },
    );
  }

  const user = await prisma.user.create({
    data: { email, username, passwordHash: await hashPassword(input.password) },
  });
  try {
    await sendVerificationEmail(user, appOrigin(req));
  } catch (err) {
    console.error("[auth] verification email failed:", err);
    return NextResponse.json(
      { error: "Account created, but the verification email could not be sent. Use “Resend” on the sign-in page." },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true });
}
