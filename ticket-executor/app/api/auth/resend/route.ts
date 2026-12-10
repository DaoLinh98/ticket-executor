import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { appOrigin, sendVerificationEmail } from "@/lib/auth";
import { clientIp, normalizeEmail, normalizeUsername, rateLimit } from "@/lib/authCore";

export const dynamic = "force-dynamic";

// POST /api/auth/resend — send a fresh verification link. Body: { identifier }
// (email or username). Always answers ok, so it cannot be used to probe which
// accounts exist.
export async function POST(req: Request) {
  if (!rateLimit(`resend:${clientIp(req)}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }
  let body: { identifier?: unknown };
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const identifier = typeof body.identifier === "string" ? body.identifier : "";
  const user = identifier
    ? await prisma.user.findFirst({
        where: { OR: [{ email: normalizeEmail(identifier) }, { username: normalizeUsername(identifier) }] },
      })
    : null;
  if (user && user.status === "unverified") {
    await sendVerificationEmail(user, appOrigin(req)).catch((err) =>
      console.error("[auth] verification email failed:", err),
    );
  }
  return NextResponse.json({ ok: true });
}
