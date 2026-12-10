import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// PATCH /api/admin/users/:id — Body: { action: "approve" | "reject" }. Admin only.
// Rejecting also ends the user's sessions. Admins cannot be rejected.
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await currentUser();
  if (me?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { action?: unknown };
  if (body.action !== "approve" && body.action !== "reject") {
    return NextResponse.json({ error: "action must be approve or reject" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (user.role === "admin") return NextResponse.json({ error: "Admins cannot be changed" }, { status: 400 });
  if (user.status === "unverified") {
    return NextResponse.json({ error: "The user has not verified their email yet" }, { status: 409 });
  }

  if (body.action === "approve") {
    await prisma.user.update({ where: { id }, data: { status: "active" } });
  } else {
    await prisma.$transaction([
      prisma.user.update({ where: { id }, data: { status: "rejected" } }),
      prisma.session.deleteMany({ where: { userId: id } }),
    ]);
  }
  return NextResponse.json({ ok: true });
}
