import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CALENDAR_SCOPE,
  DONE_COLOR_ID,
  TEAM_CALENDAR_SCOPES,
  consentUrl,
  exchangeCode,
  googleSetup,
  newPkce,
  type GoogleSetup,
} from "@vabrato/lib/integrations";
import { createFakeGoogle, fakeFetch } from "@vabrato/lib/integrations/fake-google";

// One Google calendar per deal (0049): what goes on each, sharing with the
// team, Graphite for done tasks, and calendars removed when a deal is
// cancelled. Google is the fake; the database is a small in-memory fake of
// the service client. Fictional people and deals.

type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};

function from(table: string) {
  db[table] ??= [];
  const filters: ((r: Row) => boolean)[] = [];
  const field = (r: Row, col: string) => (col.startsWith("content->>") ? (r.content as Row)?.[col.slice(10)] : r[col]);
  let mode: "select" | "update" | "delete" | "upsert" | "insert" = "select";
  let patch: Row | Row[] = {};
  let conflict = "";
  let single = false;
  const run = () => {
    const rows = db[table]!;
    const hit = (r: Row) => filters.every((f) => f(r));
    let data: Row[] | null = null;
    if (mode === "select") data = rows.filter(hit);
    else if (mode === "update") {
      data = rows.filter(hit);
      for (const r of data) Object.assign(r, patch);
    } else if (mode === "delete") db[table] = rows.filter((r) => !hit(r));
    else if (mode === "insert") for (const p of Array.isArray(patch) ? patch : [patch]) rows.push({ id: randomBytes(8).toString("hex"), ...p });
    else
      for (const p of Array.isArray(patch) ? patch : [patch]) {
        const at = rows.findIndex((r) => r[conflict] === p[conflict]);
        if (at >= 0) rows[at] = { ...rows[at], ...p };
        else rows.push({ ...p });
      }
    return { data: single ? (data?.[0] ?? null) : data, error: null };
  };
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => (filters.push((r) => field(r, c) === v), q),
    neq: (c: string, v: unknown) => (filters.push((r) => field(r, c) !== v), q),
    gte: (c: string, v: string) => (filters.push((r) => String(field(r, c)) >= v), q),
    in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(field(r, c))), q),
    is: (c: string, v: unknown) => (filters.push((r) => (field(r, c) ?? null) === v), q),
    limit: () => q,
    maybeSingle: () => ((single = true), q),
    update: (p: Row) => ((mode = "update"), (patch = p), q),
    delete: () => ((mode = "delete"), q),
    insert: (p: Row | Row[]) => ((mode = "insert"), (patch = p), q),
    upsert: (p: Row | Row[], o: { onConflict: string }) => ((mode = "upsert"), (patch = p), (conflict = o.onConflict), q),
    then: (ok: (x: { data: unknown; error: null }) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, bad),
  };
  return q;
}

vi.mock("@vabrato/lib", async (orig) => ({ ...(await orig<typeof import("@vabrato/lib")>()), createServiceSupabase: () => ({ from }) }));
vi.mock("@/lib/appointment-kinds", async (orig) => ({ ...(await orig<typeof import("@/lib/appointment-kinds")>()), pacificToday: () => "2026-11-17" }));

const { desiredDealCalendars, sharingPlan, syncDealCalendars, teamGoogleAccounts, calendarName } = await import("./deal-calendars");

const FAKE = "http://fake-google.test";
const ENV = {
  GOOGLE_INTEGRATION_CLIENT_ID: "fake-client.apps.example.test",
  GOOGLE_INTEGRATION_CLIENT_SECRET: "fake-secret",
  INTEGRATIONS_TOKEN_KEY: randomBytes(32).toString("base64"),
  GOOGLE_ACCOUNTS_BASE_URL: FAKE,
  GOOGLE_OAUTH_BASE_URL: FAKE,
  GOOGLE_API_BASE_URL: FAKE,
};
const setup = (() => {
  const s = googleSetup(ENV);
  if (!s.ok) throw new Error("setup");
  return s.setup;
})() as GoogleSetup;
const CONSOLE = "https://console.example.test";
const OWNER = "owner@example.test";

const AGENT = "c1000000-0000-4000-8000-00000000c001";
const D = (n: number) => `d1000000-0000-4000-8000-00000000000${n}`;
const T = (n: number) => `71000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const deal = (n: number, o: Row = {}) => ({
  id: D(n),
  address: `${n} Example Lane, San Carlos`,
  status: "active",
  ratification_date: "2026-11-02",
  days_to_close: 30,
  rent_back_days: 0,
  seller_type: "normal",
  seller_name: null,
  agent_id: AGENT,
  is_test: false,
  agent: { full_name: "Avery Example" },
  ...o,
});
const task = (n: number, dealN: number, o: Row = {}) => ({ id: T(n), deal_id: D(dealN), title: `Task ${n}`, owner: "VA", due_date: "2026-11-10", offset_days: 8, done: false, ...o });

let g: ReturnType<typeof createFakeGoogle>;

async function tokenFor(scopes: readonly string[]): Promise<string> {
  const { verifier, challenge } = newPkce();
  const redirectUri = "http://console.test/integrations/google/callback";
  const res = await g.handle(new Request(consentUrl(setup, { redirectUri, state: "st", challenge, scopes, includeGranted: false })));
  const code = new URL(res.headers.get("location")!).searchParams.get("code")!;
  return (await exchangeCode(setup, { code, verifier, redirectUri })).accessToken;
}
const sync = (access: string, scopes: readonly string[] = TEAM_CALENDAR_SCOPES) => syncDealCalendars(setup, access, { scopes: [...scopes], ownerEmail: OWNER, consoleUrl: CONSOLE });

beforeAll(() => {
  g = createFakeGoogle({ email: OWNER });
  vi.stubGlobal("fetch", fakeFetch(g));
});
afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  for (const c of g.calendars()) g.deleteCalendar(c.id);
  g.log.length = 0;
  db.deals = [deal(1), deal(2, { is_test: true }), deal(3, { status: "cancelled" }), deal(4, { status: "closed", ratification_date: "2025-01-02" })];
  db.deal_contingencies = [{ id: "c0n1", deal_id: D(1), kind: "appraisal", offset_days: 8, due_date: "2026-11-10" }];
  db.tasks = [task(1, 1), task(2, 1, { done: true, title: "Order NHD report" }), task(3, 2)];
  db.ai_drafts = [
    {
      id: "a1000000-0000-4000-8000-000000000001",
      kind: "appointment",
      status: "approved",
      deal_id: D(1),
      owner_id: "b1000000-0000-4000-8000-00000000b001",
      owner: { full_name: "Blake Example" },
      content: { title: "Inspection", date: "2026-11-20", start: "10:00", minutes: 60, location: "", with: "" },
    },
  ];
  db.profiles = [
    { email: "agent@vabrato.example", google_calendar_email: null, role: "agent" },
    { email: "va@vabrato.example", google_calendar_email: "va.personal@example.test", role: "va" },
    { email: OWNER, google_calendar_email: null, role: "admin" },
    { email: "seller@example.test", google_calendar_email: null, role: "seller" },
    { email: "not an email", google_calendar_email: null, role: "tc" },
  ];
  db.deal_calendars = [];
  db.deal_calendar_events = [];
  db.deal_members = [];
  db.staff_audit = [];
  db.staff_notifications = [];
  db.notifications = [];
});

describe("what goes on each deal's calendar", () => {
  it("one per real deal, named after the property: key dates with acceptance, every task, and its appointments", async () => {
    const specs = await desiredDealCalendars(CONSOLE);
    expect(specs.map((s) => s.dealId)).toEqual([D(1)]);
    const [one] = specs;
    expect(one!.name).toBe("1 Example Lane, San Carlos");
    const keys = one!.events.map((e) => e.sourceKey).sort();
    expect(keys).toEqual([`appt:a1000000-0000-4000-8000-000000000001`, `deal:${D(1)}:accept`, `deal:${D(1)}:coe`, `deal:${D(1)}:cr:appraisal`, `task:${T(1)}`, `task:${T(2)}`].sort());
  });

  it("a done task is Graphite (dark grey); an open one has the calendar's own color", async () => {
    const [one] = await desiredDealCalendars(CONSOLE);
    const byKey = new Map(one!.events.map((e) => [e.sourceKey, e.body]));
    expect(byKey.get(`task:${T(2)}`)).toMatchObject({ summary: "Order NHD report · VA", colorId: DONE_COLOR_ID, start: { date: "2026-11-10" }, end: { date: "2026-11-11" } });
    expect(byKey.get(`task:${T(1)}`)!.colorId).toBeNull();
    expect(byKey.get(`deal:${D(1)}:coe`)!.colorId).toBeUndefined();
  });

  it("shares with each staff member's Google account (or their email), never the owner's own, members or bad addresses", async () => {
    expect(await teamGoogleAccounts(OWNER)).toEqual(["agent@vabrato.example", "va.personal@example.test"]);
  });

  it("works out who to add and take away", () => {
    expect(sharingPlan(["a@x.test", "b@x.test"], ["b@x.test", "c@x.test"])).toEqual({ add: ["c@x.test"], remove: ["a@x.test"] });
  });

  it("keeps a long address to a calendar name Google takes", () => {
    expect(calendarName(`  ${"A".repeat(250)} `)).toHaveLength(200);
    expect(calendarName("   ")).toBe("Deal");
  });
});

describe("syncing deal calendars against the fake Google", () => {
  it("makes the calendar, fills it, shares it with the team (Google emails each an Add link), and a second run changes nothing", async () => {
    const access = await tokenFor(TEAM_CALENDAR_SCOPES);
    const first = await sync(access);
    expect(first).toMatchObject({ calendars: 1, created: 1, deleted: 0, failed: 0, sharingNeedsReconnect: false });
    const [cal] = g.calendars(OWNER);
    expect(cal!.summary).toBe("1 Example Lane, San Carlos");
    expect(g.sharing(cal!.id)).toEqual({ "agent@vabrato.example": "writer", "va.personal@example.test": "writer" });
    expect(g.events(OWNER).filter((e) => e.calendarId === cal!.id)).toHaveLength(6);
    expect(db.deal_calendars).toEqual([expect.objectContaining({ deal_id: D(1), google_calendar_id: cal!.id, shared_with: ["agent@vabrato.example", "va.personal@example.test"] })]);
    expect(g.log.some((l) => l.path.includes("/acl") && l.method === "POST")).toBe(true);

    const again = await sync(access);
    expect(again).toMatchObject({ created: 0, changes: 0, failed: 0 });
  });

  it("turns a task Graphite when it's marked done, and back when it isn't", async () => {
    const access = await tokenFor(TEAM_CALENDAR_SCOPES);
    await sync(access);
    const event = () => g.events(OWNER).find((e) => (e.body.extendedProperties as { private: { vabratoKey: string } }).private.vabratoKey === `task:${T(1)}`)!;
    expect(event().body.colorId).toBeNull();
    db.tasks!.find((t) => t.id === T(1))!.done = true;
    expect((await sync(access)).changes).toBe(1);
    expect(event().body.colorId).toBe(DONE_COLOR_ID);
    db.tasks!.find((t) => t.id === T(1))!.done = false;
    await sync(access);
    expect(event().body.colorId).toBeNull();
  });

  it("follows a moved date, a renamed address, and staff changes", async () => {
    const access = await tokenFor(TEAM_CALENDAR_SCOPES);
    await sync(access);
    db.tasks!.find((t) => t.id === T(1))!.due_date = "2026-11-12";
    db.deals!.find((d) => d.id === D(1))!.address = "1 Example Lane (corrected), San Carlos";
    db.profiles = db.profiles!.filter((p) => p.role !== "va");
    await sync(access);
    const [cal] = g.calendars(OWNER);
    expect(cal!.summary).toBe("1 Example Lane (corrected), San Carlos");
    expect(g.sharing(cal!.id)).toEqual({ "agent@vabrato.example": "writer" });
    const moved = g.events(OWNER).find((e) => (e.body.extendedProperties as { private: { vabratoKey: string } }).private.vabratoKey === `task:${T(1)}`)!;
    expect(moved.body.start).toEqual({ date: "2026-11-12" });
  });

  it("deletes the calendar in Google when the deal is cancelled", async () => {
    const access = await tokenFor(TEAM_CALENDAR_SCOPES);
    await sync(access);
    db.deals!.find((d) => d.id === D(1))!.status = "cancelled";
    expect(await sync(access)).toMatchObject({ deleted: 1, failed: 0 });
    expect(g.calendars(OWNER)).toEqual([]);
    expect(db.deal_calendars).toEqual([]);
    expect(db.deal_calendar_events).toEqual([]);
  });

  it("makes the calendar again if someone deletes it in Google", async () => {
    const access = await tokenFor(TEAM_CALENDAR_SCOPES);
    await sync(access);
    g.deleteCalendar(g.calendars(OWNER)[0]!.id);
    db.tasks!.find((t) => t.id === T(1))!.title = "Task 1, renamed";
    const r = await sync(access);
    expect(r).toMatchObject({ created: 1, failed: 0 });
    const [cal] = g.calendars(OWNER);
    expect(g.events(OWNER).filter((e) => e.calendarId === cal!.id)).toHaveLength(6);
  });

  it("without the sharing permission: calendars are made and filled, not shared, and the result says to reconnect", async () => {
    const access = await tokenFor([CALENDAR_SCOPE]);
    const r = await sync(access, [CALENDAR_SCOPE]);
    expect(r).toMatchObject({ calendars: 1, created: 1, failed: 0, sharingNeedsReconnect: true });
    expect(g.sharing(g.calendars(OWNER)[0]!.id)).toEqual({});
    expect(g.log.some((l) => l.path.includes("/acl"))).toBe(false);
  });
});

// Changes made in Google come back (PR 1c). Every sync reads Google's changes
// first, then writes the console's state, as syncTeamCalendar does.
const { pullDealCalendars, ensureDealWatches, knownChannel } = await import("./calendar-inbound");

describe("changes made in Google Calendar come back (PR 1c)", () => {
  let access: string;
  const fullSync = async () => {
    const pulled = await pullDealCalendars(setup, access, CONSOLE);
    const pushed = await sync(access);
    return { pulled, pushed };
  };
  const eventFor = (key: string) => g.events(OWNER).find((e) => (e.body.extendedProperties as { private: { vabratoKey: string } }).private.vabratoKey === key)!;
  const dealRow = () => db.deals!.find((d) => d.id === D(1))!;
  const taskRow = (n: number) => db.tasks!.find((t) => t.id === T(n))!;

  beforeEach(async () => {
    access = await tokenFor(TEAM_CALENDAR_SCOPES);
    await fullSync();
    g.log.length = 0;
  });

  it("our own writes come back unchanged: a second sync changes nothing in Google or the console", async () => {
    const { pulled, pushed } = await fullSync();
    expect(pulled).toEqual({ applied: 0, restored: 0, failed: 0 });
    expect(pushed).toMatchObject({ changes: 0, failed: 0 });
    expect(g.log.filter((l) => l.method !== "GET")).toEqual([]);
    expect(db.staff_audit).toEqual([]);
  });

  it("a task turned Graphite in Google is marked Done, and un-done when the color is taken off", async () => {
    g.editEvent(eventFor(`task:${T(1)}`).id, { colorId: DONE_COLOR_ID });
    expect((await fullSync()).pulled.applied).toBe(1);
    expect(taskRow(1)).toMatchObject({ done: true });
    expect(db.staff_audit).toEqual([expect.objectContaining({ action: "task_done_changed", ref_id: D(1), detail: expect.objectContaining({ source: "google", done: true }) })]);
    g.editEvent(eventFor(`task:${T(1)}`).id, { colorId: null });
    await fullSync();
    expect(taskRow(1)).toMatchObject({ done: false });
  });

  it("a task moved in Google gets the new date; one moved onto a weekend rolls to Monday in both places", async () => {
    g.editEvent(eventFor(`task:${T(1)}`).id, { start: { date: "2026-11-12" }, end: { date: "2026-11-13" } });
    await fullSync();
    expect(taskRow(1)).toMatchObject({ due_date: "2026-11-12", offset_days: 10 });
    g.editEvent(eventFor(`task:${T(1)}`).id, { start: { date: "2026-11-14" }, end: { date: "2026-11-15" } }); // Saturday
    await fullSync();
    expect(taskRow(1).due_date).toBe("2026-11-16");
    expect(eventFor(`task:${T(1)}`).body.start).toEqual({ date: "2026-11-16" });
  });

  it("close of escrow moved in Google applies at once: days to close, the event, an audit entry and the agent's bell", async () => {
    g.editEvent(eventFor(`deal:${D(1)}:coe`).id, { start: { date: "2026-12-09" }, end: { date: "2026-12-10" } });
    const { pulled } = await fullSync();
    expect(pulled.applied).toBe(1);
    expect(dealRow().days_to_close).toBe(37);
    expect(eventFor(`deal:${D(1)}:coe`).body.start).toEqual({ date: "2026-12-09" });
    expect(db.staff_audit).toEqual([
      expect.objectContaining({ action: "deal_dates_changed", actor_id: null, detail: { source: "google", changes: { coe: { from: "2026-12-02", to: "2026-12-09" } } } }),
    ]);
    expect(db.staff_notifications).toEqual([expect.objectContaining({ recipient_id: AGENT, kind: "deal_dates_changed", title: "Dates changed in Google Calendar on 1 Example Lane, San Carlos" })]);
  });

  it("a contingency removal moved in Google applies at once", async () => {
    g.editEvent(eventFor(`deal:${D(1)}:cr:appraisal`).id, { start: { date: "2026-11-16" }, end: { date: "2026-11-17" } });
    await fullSync();
    expect(db.deal_contingencies![0]).toMatchObject({ due_date: "2026-11-16", offset_days: 14 });
  });

  it("the acceptance date and titles aren't changed from Google: they're put back", async () => {
    g.editEvent(eventFor(`deal:${D(1)}:accept`).id, { start: { date: "2026-11-05" }, end: { date: "2026-11-06" } });
    g.editEvent(eventFor(`task:${T(1)}`).id, { summary: "Renamed in Google" });
    await fullSync();
    expect(dealRow().ratification_date).toBe("2026-11-02");
    expect(eventFor(`deal:${D(1)}:accept`).body.start).toEqual({ date: "2026-11-02" });
    expect(eventFor(`task:${T(1)}`).body.summary).toBe("Task 1 · VA");
  });

  it("an event deleted in Google is put back, and the deal's agent is told", async () => {
    const before = eventFor(`deal:${D(1)}:coe`).id;
    g.deleteEventInGoogle(before);
    const { pulled } = await fullSync();
    expect(pulled.restored).toBe(1);
    expect(eventFor(`deal:${D(1)}:coe`).id).not.toBe(before);
    expect(db.staff_notifications).toEqual([expect.objectContaining({ kind: "calendar_event_restored", recipient_id: AGENT })]);
  });

  it("an appointment moved in Google gets the new day and time, and its owner is told", async () => {
    g.editEvent(eventFor(`appt:a1000000-0000-4000-8000-000000000001`).id, {
      start: { dateTime: "2026-11-21T19:30:00.000Z", timeZone: "America/Los_Angeles" },
      end: { dateTime: "2026-11-21T20:00:00.000Z", timeZone: "America/Los_Angeles" },
    });
    await fullSync();
    expect(db.ai_drafts![0]!.content).toMatchObject({ date: "2026-11-21", start: "11:30", minutes: 30 });
    expect(db.staff_notifications).toEqual([expect.objectContaining({ kind: "appointment_moved", recipient_id: "b1000000-0000-4000-8000-00000000b001" })]);
  });

  it("an expired sync token means one full read, with no changes made", async () => {
    g.expireSyncTokens();
    const { pulled, pushed } = await fullSync();
    expect(pulled).toEqual({ applied: 0, restored: 0, failed: 0 });
    expect(pushed.changes).toBe(0);
  });

  it("events people add to a deal calendar themselves are left alone", async () => {
    const cal = g.calendars(OWNER)[0]!;
    await fetch(`${FAKE}/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events`, {
      method: "POST",
      headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
      body: JSON.stringify({ summary: "Coffee with the lender", start: { date: "2026-11-11" }, end: { date: "2026-11-12" } }),
    });
    const { pulled, pushed } = await fullSync();
    expect(pulled.applied).toBe(0);
    expect(pushed.changes).toBe(0);
    expect(g.events(OWNER).some((e) => e.body.summary === "Coffee with the lender")).toBe(true);
  });

  it("keeps a push channel on each deal calendar (https only), checks its secret, and renews only near the end", async () => {
    expect(await ensureDealWatches(setup, access, "http://localhost:3000")).toBe(0);
    expect(await ensureDealWatches(setup, access, CONSOLE)).toBe(1);
    const [ch] = g.channels().filter((c) => c.calendarId === db.deal_calendars![0]!.google_calendar_id);
    expect(ch!.address).toBe(`${CONSOLE}/api/integrations/google/calendar-push`);
    expect(await knownChannel(ch!.id, ch!.token)).toBe(true);
    expect(await knownChannel(ch!.id, "wrong")).toBe(false);
    expect(await knownChannel("nope", ch!.token)).toBe(false);
    expect(await knownChannel(null, null)).toBe(false);
    expect(db.deal_calendars![0]!.channel_token_hash).not.toBe(ch!.token);
    expect(await ensureDealWatches(setup, access, CONSOLE)).toBe(0);
    db.deal_calendars![0]!.channel_expires_at = new Date(Date.now() + 3600_000).toISOString();
    expect(await ensureDealWatches(setup, access, CONSOLE)).toBe(1);
    expect(g.channels()).toHaveLength(1); // the old one was stopped
  });
});
