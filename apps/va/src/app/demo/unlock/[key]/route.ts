import { NextResponse } from "next/server";
import { DEMO_COOKIE, DEMO_COOKIE_MAX_AGE } from "@vabrato/lib";
import { demoOpen, demoService } from "@/lib/demo-sign-in";

// Demo sign-in (TEMPORARY, 0052): the private link. Opening the current
// link unlocks this device for 30 days and goes to /demo. Anything else,
// including every link once demo sign-in is off, is "not found". Never
// cached, and the address (which holds the key) is never sent on as a
// referrer.

export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!(await demoOpen(demoService(), key))) return new NextResponse("Not found", { status: 404, headers: PRIVATE });

  const response = NextResponse.redirect(new URL("/demo", request.url), { status: 303, headers: PRIVATE });
  response.cookies.set(DEMO_COOKIE, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DEMO_COOKIE_MAX_AGE,
  });
  return response;
}
