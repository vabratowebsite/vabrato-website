import { timingSafeEqual } from "node:crypto";
import { NextResponse, after } from "next/server";
import { requestCalendarPull } from "@/lib/team-calendar";

// The backstop for Google's pushes (per-deal calendars PR 1c): pg_cron pokes
// this every 10 minutes (poke_calendar_pull(), 0050) with
// `Authorization: Bearer $CRON_SECRET`. It answers at once and syncs after:
// read what changed in Google, write the console's state back, renew push
// channels that are about to end.

function authorized(header: string | null, secret: string): boolean {
  const a = Buffer.from(header ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authorized(request.headers.get("authorization"), secret)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  after(() => requestCalendarPull());
  return NextResponse.json({ ok: true });
}
