import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, createUser, type Query, type TestDb } from "./harness";

// 0048: changing a deal's dates. The console writes the rows under the
// existing policies, then record_deal_change() logs the change and tells the
// deal's agent. Fictional people and deals.

const U = {
  admin: "a1000000-0000-4000-8000-0000000048a1",
  agent: "c1000000-0000-4000-8000-0000000048c1",
  agent2: "c2000000-0000-4000-8000-0000000048c2",
  va: "c3000000-0000-4000-8000-0000000048c3",
  seller: "e1000000-0000-4000-8000-0000000048e1",
  buyer: "f1000000-0000-4000-8000-0000000048f1",
} as const;
type Who = keyof typeof U | "anon";
const DEAL = "d1000000-0000-4000-8000-0000000048d1";
const DETAIL = { coe: { from: "2026-04-01", to: "2026-04-08" } };

describe("deal dates (0048)", () => {
  let t: TestDb;
  const as = <T>(who: Who, fn: (q: Query) => Promise<T>) => t.as(who === "anon" ? "anon" : "authenticated", who === "anon" ? null : U[who], fn);
  const record = (who: Who, action = "deal_dates_changed", detail: unknown = DETAIL) =>
    as(who, (q) => q(`select public.record_deal_change($1, $2, $3::jsonb)`, [DEAL, action, JSON.stringify(detail)]));
  // as() rolls back; this keeps the rows, called with the person's id (as the console does).
  const recordKeep = async (who: keyof typeof U, action = "deal_dates_changed") => {
    await t.query(`select set_config('request.jwt.claim.sub', $1, false)`, [U[who]]);
    try {
      await t.query(`select public.record_deal_change($1, $2, $3::jsonb)`, [DEAL, action, JSON.stringify(DETAIL)]);
    } finally {
      await t.query(`select set_config('request.jwt.claim.sub', '', false)`);
    }
  };

  beforeAll(async () => {
    t = await createTestDb();
    await createUser(t, U.admin, { role: "admin" });
    await createUser(t, U.agent, { role: "agent" });
    await createUser(t, U.agent2, { role: "agent" });
    await createUser(t, U.va, { role: "va" });
    await createUser(t, U.seller, { role: "seller" });
    await createUser(t, U.buyer);
    await t.query(`insert into deals (id, address, ratification_date, days_to_close, agent_id, created_by) values ($1, '1 Fixture Way, Belmont', '2026-03-02', 30, $2, $2)`, [DEAL, U.agent]);
    await t.query(`insert into deal_members (deal_id, profile_id, member_role) values ($1, $2, 'seller')`, [DEAL, U.seller]);
    await t.query(`insert into deal_contingencies (deal_id, kind, offset_days, due_date) values ($1, 'appraisal', 8, '2026-03-10')`, [DEAL]);
    await t.query(`insert into tasks (deal_id, title, owner, phase, offset_days, due_date) values ($1, 'Fixture task', 'VA', 'after_ratification', 1, '2026-03-03')`, [DEAL]);
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.exec(`delete from staff_audit; delete from staff_notifications; delete from deal_members where member_role <> 'seller';`);
  });

  it("the deal's agent changes the dates: rows update under the existing policies and the change is logged", async () => {
    const rows = await as("agent", async (q) => {
      await q(`update deals set days_to_close = 37 where id = $1`, [DEAL]);
      await q(`update deal_contingencies set due_date = '2026-03-16', offset_days = 14 where deal_id = $1`, [DEAL]);
      await q(`update tasks set due_date = '2026-03-04' where deal_id = $1`, [DEAL]);
      return q<{ days_to_close: number }>(`select days_to_close from deals where id = $1`, [DEAL]);
    });
    expect(rows).toEqual([{ days_to_close: 37 }]);
    await recordKeep("agent");
    expect(await t.query(`select actor_id, action, ref_table, ref_id, detail from staff_audit`)).toEqual([
      { actor_id: U.agent, action: "deal_dates_changed", ref_table: "deals", ref_id: DEAL, detail: DETAIL },
    ]);
    // The agent made the change, so no bell for them.
    expect(await t.query(`select * from staff_notifications`)).toEqual([]);
  });

  it("someone else changing the dates rings the deal's agent", async () => {
    await recordKeep("admin");
    expect(await as("agent", (q) => q(`select kind, title, ref_table, ref_id from staff_notifications`))).toEqual([
      { kind: "deal_dates_changed", title: "Dates changed on 1 Fixture Way, Belmont", ref_table: "deals", ref_id: DEAL },
    ]);
  });

  it("a VA added to the deal can change and record dates; a task move is logged without a bell", async () => {
    await t.query(`insert into deal_members (deal_id, profile_id, member_role) values ($1, $2, 'va')`, [DEAL, U.va]);
    await recordKeep("va", "task_date_moved");
    expect(await t.query(`select actor_id, action from staff_audit`)).toEqual([{ actor_id: U.va, action: "task_date_moved" }]);
    expect(await t.query(`select * from staff_notifications`)).toEqual([]);
  });

  it("refuses staff without access to the deal, members and signed-out visitors", async () => {
    await expect(record("agent2")).rejects.toThrow(/not_allowed/);
    await expect(record("va")).rejects.toThrow(/not_allowed/);
    await expect(record("seller")).rejects.toThrow(/not_allowed/);
    await expect(record("buyer")).rejects.toThrow(/not_allowed/);
    await expect(record("anon")).rejects.toThrow(/permission denied/);
    // And none of them can change the dates directly.
    expect(await as("agent2", (q) => q(`update deals set days_to_close = 99 where id = $1 returning id`, [DEAL]))).toEqual([]);
    expect(await as("seller", (q) => q(`update deals set days_to_close = 99 where id = $1 returning id`, [DEAL]))).toEqual([]);
    expect(await as("seller", (q) => q(`update tasks set due_date = '2026-05-01' where deal_id = $1 returning id`, [DEAL]))).toEqual([]);
    expect(await as("seller", (q) => q(`update deal_contingencies set due_date = '2026-05-01' where deal_id = $1 returning id`, [DEAL]))).toEqual([]);
  });

  it("refuses unknown actions and oversized detail", async () => {
    await expect(record("admin", "deal_deleted")).rejects.toThrow(/unknown_action/);
    await expect(record("admin", "deal_dates_changed", ["not", "an", "object"])).rejects.toThrow(/bad_detail/);
    await expect(record("admin", "deal_dates_changed", { note: "x".repeat(5000) })).rejects.toThrow(/bad_detail/);
  });

  it("can't be called signed out", async () => {
    expect(await t.query(`select has_function_privilege('anon', 'public.record_deal_change(uuid, text, jsonb)', 'execute') as ok`)).toEqual([{ ok: false }]);
  });
});
