import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// GET /api/admin/users — every account, pending ones first. Admin only.
export async function GET() {
  const me = await currentUser();
  if (me?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const users = await prisma.user.findMany({
    select: { id: true, email: true, username: true, role: true, status: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const rank = (s: string) => (s === "pending" ? 0 : 1);
  users.sort((a, b) => rank(a.status) - rank(b.status));
  return NextResponse.json({ users });
}
