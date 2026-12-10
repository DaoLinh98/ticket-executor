import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken, adminEmails, isAdminEmail } from "@/lib/authCore";
import { sendMail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

// GET /api/auth/verify?token=… — the link in the verification email. Marks the
// email verified: ADMIN_EMAIL becomes an active admin, everyone else waits for
// approval. Redirects to /login, which explains the outcome from `?verified=`.
export async function GET(req: NextRequest) {
  const to = req.nextUrl.clone(); // keeps the deployment's basePath
  to.pathname = "/login";
  to.search = "";
  const done = (outcome: string) => {
    to.searchParams.set("verified", outcome);
    return NextResponse.redirect(to);
  };

  const token = req.nextUrl.searchParams.get("token") ?? "";
  const record = token
    ? await prisma.emailVerificationToken.findUnique({
        where: { tokenHash: hashToken(token) },
        include: { user: true },
      })
    : null;
  if (!record || record.expiresAt.getTime() < Date.now()) return done("invalid");

  const { user } = record;
  await prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } });
  if (user.status !== "unverified") return done(user.status === "active" ? "active" : "pending");

  if (isAdminEmail(user.email)) {
    await prisma.user.update({ where: { id: user.id }, data: { status: "active", role: "admin" } });
    return done("active");
  }

  await prisma.user.update({ where: { id: user.id }, data: { status: "pending" } });
  const admins = adminEmails();
  if (admins.length > 0) {
    await sendMail(
      admins.join(","),
      "D-Agent: new account awaiting approval",
      `${user.username} <${user.email}> verified their email and is waiting for approval.\n\nApprove or reject it on the Users page.`,
    ).catch((err) => console.error("[auth] admin notification failed:", err));
  }
  return done("pending");
}
