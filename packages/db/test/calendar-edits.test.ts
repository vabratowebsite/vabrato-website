import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, createUser, type Query, type TestDb } from "./harness";

// 0051: rename and edit from either side. Approved appointments change only
// through set_appointment_content() (staff who work the lead or deal, or the
// server applying a change made in Google); tasks get their own name; the
// "Vabrato" calendar gets a sync token and push channel. Fictional people.

const U = {
  agent: "c1000000-0000-4000-8000-0000000051c1",
  agent2: "c2000000-0000-4000-8000-0000000051c2",
  seller: "e1000000-0000-4000-8000-0000000051e1",
} as const;
type Who = keyof typeof U | "anon" | "service";
const DEAL = "d1000000-0000-4000-8000-0000000051d1";
const APPT = { title: "Final walkthrough", date: "2026-12-15", start: "10:00", minutes: 60, location: "1 Fixture Way, Belmont", with: "Dana" };

describe("rename and edit from either side (0051)", () => {
  let t: TestDb;
  let appt: string;
  let draft: string;
  let task: string;
  const as = <T>(who: Who, fn: (q: Query) => Promise<T>) =>
    t.as(who === "anon" ? "anon" : who === "service" ? "service_role" : "authenticated", who === "anon" || who === "service" ? null : U[who], fn);
  const edit = (q: Query, id: string, content: Record<string, unknown>) => q<{ c: Record<string, unknown> }>(`select set_appointment_content($1, $2::jsonb) as c`, [id, JSON.stringify(content)]);

  beforeAll(async () => {
    t = await createTestDb();
    await createUser(t, U.agent, { role: "agent" });
    await createUser(t, U.agent2, { role: "agent" });
    await createUser(t, U.seller, { role: "seller" });
    await t.query(`insert into deals (id, address, ratification_date, agent_id, created_by) values ($1, '1 Fixture Way, Belmont', '2026-11-02', $2, $2)`, [DEAL, U.agent]);
    await t.query(`insert into deal_members (deal_id, profile_id, member_role) values ($1, $2, 'seller')`, [DEAL, U.seller]);
    const ins = `insert into ai_drafts (owner_id, kind, deal_id, subject, body, content) values ($1, 'appointment', $2, 'Walkthrough', 'Hi Dana,', $3) returning id`;
    appt = (await t.query<{ id: string }>(ins, [U.agent, DEAL, APPT]))[0]!.id;
    draft = (await t.query<{ id: string }>(ins, [U.agent, DEAL, APPT]))[0]!.id;
    await t.query(`update ai_drafts set status = 'approved' where id = $1`, [appt]);
    task = (await t.query<{ id: string }>(`insert into tasks (deal_id, title, owner, phase, offset_days, due_date) values ($1, 'Order natural hazard disclosure', 'Agent', 'after_ratification', 3, '2026-11-05') returning id`, [DEAL]))[0]!.id;
  });
  afterAll(() => t.close());

  describe("approved appointments", () => {
    it("staff who work the deal change it; the rest of it is kept, the confirmation too", async () => {
      const r = await as("agent", async (q) => {
        const [out] = await edit(q, appt, { start: "11:30", notes: "Bring the keys from the office.", title: "Final walk" });
        const [row] = await q<{ subject: string; body: string; status: string }>(`select subject, body, status from ai_drafts where id = $1`, [appt]);
        return { content: out!.c, row };
      });
      expect(r.content).toMatchObject({ ...APPT, start: "11:30", title: "Final walk", notes: "Bring the keys from the office." });
      expect(r.row).toEqual({ subject: "Walkthrough", body: "Hi Dana,", status: "approved" });
    });

    it("the server applies a change made in Google (no signed-in user)", async () => {
      const [out] = await as("service", (q) => edit(q, appt, { date: "2026-12-16" }));
      expect(out!.c).toMatchObject({ date: "2026-12-16" });
    });

    it("an agent who doesn't work the deal, the seller and the public can't", async () => {
      await expect(as("agent2", (q) => edit(q, appt, { start: "12:00" }))).rejects.toThrow(/not_allowed/);
      await expect(as("seller", (q) => edit(q, appt, { start: "12:00" }))).rejects.toThrow(/not_allowed/);
      await expect(as("anon", (q) => edit(q, appt, { start: "12:00" }))).rejects.toThrow(/permission denied/);
    });

    it("only approved appointments, only their own fields, only sensible values", async () => {
      await expect(as("agent", (q) => edit(q, draft, { start: "12:00" }))).rejects.toThrow(/not_approved/);
      await expect(as("agent", (q) => edit(q, appt, { subject: "x" }))).rejects.toThrow(/bad_content/);
      await expect(as("agent", (q) => edit(q, appt, { date: "next week" }))).rejects.toThrow(/bad_content/);
      await expect(as("agent", (q) => edit(q, appt, { start: "25:00" }))).rejects.toThrow(/bad_content/);
      await expect(as("agent", (q) => edit(q, appt, { minutes: 2000 }))).rejects.toThrow(/bad_content/);
      await expect(as("agent", (q) => edit(q, appt, { title: "  " }))).rejects.toThrow(/bad_content/);
      await expect(as("agent", (q) => edit(q, appt, { notes: "x".repeat(1001) }))).rejects.toThrow(/bad_content/);
    });

    it("a direct update is still refused, even with the function's setting", async () => {
      await expect(as("agent", (q) => q(`update ai_drafts set content = '{"start":"16:00"}' where id = $1`, [appt]))).rejects.toThrow(/draft_closed/);
      await expect(
        as("agent", async (q) => {
          await q(`select set_config('vabrato.appointment_edit', 'on', true)`);
          return q(`update ai_drafts set content = content || '{"start":"16:00"}' where id = $1`, [appt]);
        }),
      ).rejects.toThrow(/draft_closed/);
      await expect(as("agent", (q) => q(`update ai_drafts set body = 'Changed' where id = $1`, [appt]))).rejects.toThrow(/draft_closed/);
    });
  });

  describe("task names", () => {
    it("staff with access to the deal rename a task; the seller reads the name but can't change it", async () => {
      const name = await as("agent", async (q) => {
        await q(`update tasks set display_title = 'Order the NHD report' where id = $1`, [task]);
        return (await q<{ title: string; display_title: string }>(`select title, display_title from tasks where id = $1`, [task]))[0];
      });
      expect(name).toEqual({ title: "Order natural hazard disclosure", display_title: "Order the NHD report" });
      await t.query(`update tasks set display_title = 'Order the NHD report' where id = $1`, [task]);
      expect(await as("seller", (q) => q(`select display_title from tasks where id = $1`, [task]))).toEqual([{ display_title: "Order the NHD report" }]);
      expect(await as("seller", (q) => q(`update tasks set display_title = 'x' where id = $1 returning id`, [task]))).toEqual([]);
      expect(await as("agent2", (q) => q(`update tasks set display_title = 'x' where id = $1 returning id`, [task]))).toEqual([]);
    });

    it("a name can't be blank", async () => {
      await expect(t.query(`update tasks set display_title = '   ' where id = $1`, [task])).rejects.toThrow(/check constraint/);
    });

    it("renames are logged, without ringing the agent", async () => {
      const r = await as("agent2", (q) => q(`select record_deal_change($1, 'task_renamed', '{"task":"x"}'::jsonb)`, [DEAL]).then(() => "ok").catch((e: Error) => e.message));
      expect(r).toMatch(/not_allowed/);
      await t.query(`select set_config('request.jwt.claim.sub', $1, false)`, [U.agent]);
      await t.query(`select record_deal_change($1, 'task_renamed', '{"task":"x","from":"a","to":"b"}'::jsonb)`, [DEAL]);
      await t.query(`select set_config('request.jwt.claim.sub', '', false)`);
      expect(await t.query(`select action from staff_audit where action = 'task_renamed'`)).toHaveLength(1);
      expect(await t.query(`select id from staff_notifications where kind = 'deal_dates_changed'`)).toHaveLength(0);
    });
  });

  describe("the Vabrato calendar", () => {
    it("keeps a sync token and a push channel, server only", async () => {
      await t.query(`insert into team_calendar (singleton, connected_by, account_email, scopes, token_ciphertext) values (true, $1, 'owner@example.test', '{}', '${"x".repeat(30)}')`, [U.agent]);
      await t.query(`update team_calendar set sync_token = 'tok', channel_id = 'abc_DEF-123', channel_token_hash = $1, channel_expires_at = now()`, ["a".repeat(64)]);
      await expect(t.query(`update team_calendar set channel_id = 'bad id!'`)).rejects.toThrow(/check constraint/);
      await expect(t.query(`update team_calendar set channel_token_hash = 'nothex'`)).rejects.toThrow(/check constraint/);
      expect(await as("agent", (q) => q(`select channel_token_hash from team_calendar`).catch(() => []))).toEqual([]);
    });
  });
});
