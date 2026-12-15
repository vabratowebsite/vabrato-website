import { NextResponse, type NextRequest } from "next/server";
import { redeemDemoToken } from "@/member/demo";
import { memberSupabase } from "@/member/supabase-server";

// Demo sign-in (TEMPORARY: removed before launch, with migration 0052). The
// console sends a seller or buyer demo account here with a one-time token
// (member/demo.ts). A demo account lands in the portal; anything else goes
// to the sign-in page with the usual "link expired" message. The token is
// never logged, never cached and never sent on as a referrer.

export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const result = await redeemDemoToken(await memberSupabase(), url.searchParams.get("token_hash"), url.searchParams.get("type"));
  if (result !== "ok") console.error(`[auth/demo] not signed in: ${result}`);
  return NextResponse.redirect(new URL(result === "ok" ? "/my" : "/sign-in?error=link", url.origin), { status: 302, headers: PRIVATE });
}
