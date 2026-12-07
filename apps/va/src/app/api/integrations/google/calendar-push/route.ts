import { NextResponse, after } from "next/server";
import { knownChannel } from "@/lib/calendar-inbound";
import { requestCalendarPull } from "@/lib/team-calendar";

// Google's push for a deal calendar (per-deal calendars PR 1c): "something
// changed on this calendar". It carries no event data; the console checks the
// channel id and its secret token, answers at once, then reads the changes
// from Google itself. Google retries a push that fails, so unknown channels
// get 404 and nothing else happens.

export async function POST(request: Request) {
  const channel = request.headers.get("x-goog-channel-id");
  const token = request.headers.get("x-goog-channel-token");
  if (!(await knownChannel(channel, token))) return NextResponse.json({ error: "unknown channel" }, { status: 404 });
  // The first message only confirms the channel works.
  if (request.headers.get("x-goog-resource-state") !== "sync") after(() => requestCalendarPull());
  return new NextResponse(null, { status: 200 });
}
