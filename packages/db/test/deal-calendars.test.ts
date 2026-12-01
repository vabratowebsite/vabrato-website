import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, createUser, type Query, type TestDb } from "./harness";

// 0049: one Google calendar per deal. The calendars table is server only;
// staff with access to a deal read what's on its calendar and its name;
// each staff member sets the Google account their calendars are shared with.
// Fictional people and deals.

const U = {
  admin: "a1000000-0000-4000-8000-0000000049a1",
  agent: "c1000000-0000-4000-8000-0000000049c1",
  agent2: "c2000000-0000-4000-8000-0000000049c2",
  va: "c3000000-0000-4000-8000-0000000049c3",
  seller: "e1000000-0000-4000-8000-0000000049e1",
  buyer: "f1000000-0000-4000-8000-0000000049f1",
} as const;
type Who = keyof typeof U | "anon";
const DEAL = "d1000000-0000-4000-8000-0000000049d1";
const ACLS = "https://www.googleapis.com/auth/calendar.acls";

describe("deal calendars (0049)", () => {
  let t: TestDb;
  const as = <T>(who: Who, fn: (q: Query) => Promise<T>) => t.as(who === "anon" ? "anon" : "authenticated", who === "anon" ? null : U[who], fn);

  beforeAll(async () => {
    t = await createTestDb();
    await createUser(t, U.admin, { role: "admin" });
    await createUser(t, U.agent, { role: "agent" });
    await createUser(t, U.agent2, { role: "agent" });
    await createUser(t, U.va, { role: "va" });
    await createUser(t, U.seller, { role: "seller" });
    await createUser(t, U.buyer);
    await t.query(`insert into deals (id, address, ratification_date, agent_id, created_by) values ($1, '1 Fixture Way, Belmont', '2026-11-02', $2, $2)`, [DEAL, U.agent]);
    await t.query(`insert into deal_members (deal_id, profile_id, member_role) values ($1, $2, 'seller')`, [DEAL, U.seller]);
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.exec(`delete from deal_calendar_events; delete from deal_calendars; delete from team_calendar; update profiles set google_calendar_email = null;`);
    await t.query(`insert into deal_calendars (deal_id, google_calendar_id, name, shared_with) values ($1, 'cal-1@group.calendar.google.com', '1 Fixture Way, Belmont', '{agent@example.test}')`, [DEAL]);
    await t.query(
      `insert into deal_calendar_events (source_key, deal_id, google_event_id, content_hash) values ($1, $2, 'evt-1', repeat('a', 64)), ($3, $2, 'evt-2', repeat('b', 64))`,
      [`deal:${DEAL}:coe`, DEAL, `task:71000000-0000-4000-8000-000000000001`],
    );
  });

  it("nobody but the server reads or writes the calendars table", async () => {
    for (const who of ["admin", "agent", "seller", "anon"] as const) {
      await expect(as(who, (q) => q(`select * from deal_calendars`))).rejects.toThrow(/permission denied/);
      await expect(as(who, (q) => q(`delete from deal_calendars`))).rejects.toThrow(/permission denied/);
    }
  });

  it("staff with access to the deal read what's on its calendar; others don't, and nobody writes it", async () => {
    expect(await as("agent", (q) => q(`select source_key from deal_calendar_events order by source_key`))).toHaveLength(2);
    expect(await as("admin", (q) => q(`select source_key from deal_calendar_events`))).toHaveLength(2);
    expect(await as("agent2", (q) => q(`select source_key from deal_calendar_events`))).toEqual([]);
    expect(await as("va", (q) => q(`select source_key from deal_calendar_events`))).toEqual([]);
    expect(await as("seller", (q) => q(`select source_key from deal_calendar_events`))).toEqual([]);
    await expect(as("anon", (q) => q(`select source_key from deal_calendar_events`))).rejects.toThrow(/permission denied/);
    await expect(as("agent", (q) => q(`delete from deal_calendar_events`))).rejects.toThrow(/permission denied/);
  });

  it("the deal page gets the calendar's name, only for staff with access", async () => {
    expect(await as("agent", (q) => q(`select public.deal_calendar_name($1) as n`, [DEAL]))).toEqual([{ n: "1 Fixture Way, Belmont" }]);
    expect(await as("agent2", (q) => q(`select public.deal_calendar_name($1) as n`, [DEAL]))).toEqual([{ n: null }]);
    expect(await as("seller", (q) => q(`select public.deal_calendar_name($1) as n`, [DEAL]))).toEqual([{ n: null }]);
    await expect(as("anon", (q) => q(`select public.deal_calendar_name($1)`, [DEAL]))).rejects.toThrow(/permission denied/);
  });

  it("Settings sees how many deal calendars there are and whether they can be shared", async () => {
    expect(await as("va", (q) => q(`select * from public.deal_calendars_status()`))).toEqual([{ calendars: 1, sharing_ready: false }]);
    await t.query(`insert into team_calendar (account_email, scopes, token_ciphertext) values ('owner@example.test', $1, repeat('x', 40))`, [[
      "https://www.googleapis.com/auth/calendar.app.created",
      ACLS,
    ]]);
    expect(await as("va", (q) => q(`select * from public.deal_calendars_status()`))).toEqual([{ calendars: 1, sharing_ready: true }]);
    expect(await as("seller", (q) => q(`select * from public.deal_calendars_status()`))).toEqual([]);
    await expect(as("anon", (q) => q(`select * from public.deal_calendars_status()`))).rejects.toThrow(/permission denied/);
  });

  it("keeps only our own kinds of events", async () => {
    await expect(t.query(`insert into deal_calendar_events (source_key, deal_id, google_event_id, content_hash) values ('evil:1', $1, 'e', repeat('c', 64))`, [DEAL])).rejects.toThrow(/check/);
    await t.query(`insert into deal_calendar_events (source_key, deal_id, google_event_id, content_hash) values ($1, $2, 'e3', repeat('c', 64))`, [`deal:${DEAL}:accept`, DEAL]);
  });

  it("each staff member sets their own Google account; an admin sets anyone's; members can't", async () => {
    await as("va", (q) => q(`select public.set_google_calendar_email($1, '  VA.Personal@Example.test ')`, [U.va]));
    // as() rolls back: run it for real.
    await t.query(`select set_config('request.jwt.claim.sub', $1, false)`, [U.va]);
    await t.query(`select public.set_google_calendar_email($1, 'VA.Personal@Example.test')`, [U.va]);
    await t.query(`select set_config('request.jwt.claim.sub', '', false)`);
    expect(await t.query(`select google_calendar_email from profiles where id = $1`, [U.va])).toEqual([{ google_calendar_email: "va.personal@example.test" }]);

    await expect(as("va", (q) => q(`select public.set_google_calendar_email($1, 'x@example.test')`, [U.agent]))).rejects.toThrow(/not_allowed/);
    await as("admin", (q) => q(`select public.set_google_calendar_email($1, 'agent@example.test')`, [U.agent]));
    await expect(as("seller", (q) => q(`select public.set_google_calendar_email($1, 'x@example.test')`, [U.seller]))).rejects.toThrow(/not_allowed/);
    await expect(as("admin", (q) => q(`select public.set_google_calendar_email($1, 'x@example.test')`, [U.seller]))).rejects.toThrow(/not_staff/);
    await expect(as("agent", (q) => q(`select public.set_google_calendar_email($1, 'not an email')`, [U.agent]))).rejects.toThrow(/check/);
    await expect(as("anon", (q) => q(`select public.set_google_calendar_email($1, 'x@example.test')`, [U.agent]))).rejects.toThrow(/permission denied/);
    // Not by a direct update either.
    await expect(as("agent", (q) => q(`update profiles set google_calendar_email = 'x@example.test' where id = $1`, [U.agent]))).rejects.toThrow(/permission denied/);
  });
});
