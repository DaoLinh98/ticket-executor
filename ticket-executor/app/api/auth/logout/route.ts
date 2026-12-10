import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AUTH_COOKIE, endSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

// POST /api/auth/logout — end the session and clear the cookie.
export async function POST() {
  await endSession((await cookies()).get(AUTH_COOKIE)?.value);
  const res = NextResponse.json({ ok: true });
  res.cookies.set({
    name: AUTH_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
