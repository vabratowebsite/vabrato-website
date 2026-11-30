import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, createUser, type Query, type TestDb } from "./harness";

// 0047: an admin or the deal's agent adds a VA, TC or another agent to one
// deal; they can then open it and upload and share documents for the seller.
// Staff rows can only be written through add_deal_staff / remove_deal_staff.
// Fictional people and deals.

const U = {
  admin: "a1000000-0000-4000-8000-0000000047a1",
  agent: "c1000000-0000-4000-8000-0000000047c1",
  agent2: "c2000000-0000-4000-8000-0000000047c2",
  va: "c3000000-0000-4000-8000-0000000047c3",
  tc: "c4000000-0000-4000-8000-0000000047c4",
  seller: "e1000000-0000-4000-8000-0000000047e1",
  buyer: "f1000000-0000-4000-8000-0000000047f1",
} as const;
type Who = keyof typeof U | "anon";
const DEAL = "d1000000-0000-4000-8000-0000000047d1";
const DEAL2 = "d2000000-0000-4000-8000-0000000047d2";

describe("deal team (0047)", () => {
  let t: TestDb;
  const as = <T>(who: Who, fn: (q: Query) => Promise<T>) => t.as(who === "anon" ? "anon" : "authenticated", who === "anon" ? null : U[who], fn);
  const add = (who: Who, profile: string, deal = DEAL) => as(who, (q) => q<{ r: string }>(`select public.add_deal_staff($1, $2) as r`, [deal, profile]));
  const remove = (who: Who, profile: string, deal = DEAL) => as(who, (q) => q(`select public.remove_deal_staff($1, $2)`, [deal, profile]));
  // as() rolls back; these keep the change, called with the person's id (as the console does).
  const keep = async <R>(who: keyof typeof U, sql: string, params: unknown[]) => {
    await t.query(`select set_config('request.jwt.claim.sub', $1, false)`, [U[who]]);
    try {
      return await t.query<R>(sql, params);
    } finally {
      await t.query(`select set_config('request.jwt.claim.sub', '', false)`);
    }
  };
  const addKeep = (who: keyof typeof U, profile: string) => keep<{ r: string }>(who, `select public.add_deal_staff($1, $2) as r`, [DEAL, profile]);
  const removeKeep = (who: keyof typeof U, profile: string) => keep(who, `select public.remove_deal_staff($1, $2)`, [DEAL, profile]);
  const upload = (who: Who, name: string, deal = DEAL) =>
    as(who, (q) => q(`insert into storage.objects (bucket_id, name) values ('deal-docs', $1)`, [`deal/${deal}/staff/${name}`]));
  const docRow = (who: Who, name: string, shared = false) =>
    as(who, (q) =>
      q(`insert into deal_documents (deal_id, path, file_name, size_bytes, content_type, shared, uploaded_by) values ($1, $2, $3, 10, 'application/pdf', $4, $5)`, [
        DEAL,
        shared ? `deal/${DEAL}/${name}` : `deal/${DEAL}/staff/${name}`,
        name,
        shared,
        U[who as keyof typeof U],
      ]),
    );

  beforeAll(async () => {
    t = await createTestDb();
    await createUser(t, U.admin, { role: "admin" });
    await createUser(t, U.agent, { role: "agent" });
    await createUser(t, U.agent2, { role: "agent" });
    await createUser(t, U.va, { role: "va" });
    await createUser(t, U.tc, { role: "tc" });
    await createUser(t, U.seller, { role: "seller" });
    await createUser(t, U.buyer);
    await t.query(
      `insert into deals (id, address, ratification_date, agent_id, created_by) values ($1, '1 Fixture Way, Belmont', '2026-10-01', $2, $2), ($3, '2 Fixture Way, Belmont', '2026-10-01', $4, $4)`,
      [DEAL, U.agent, DEAL2, U.agent2],
    );
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.exec(`delete from deal_members; delete from deal_documents; delete from storage.objects; delete from staff_audit; delete from staff_notifications;`);
    await t.query(`insert into deal_members (deal_id, profile_id, member_role) values ($1, $2, 'seller')`, [DEAL, U.seller]);
  });

  it("a VA not on the deal can't see it or upload to it", async () => {
    expect(await as("va", (q) => q(`select id from deals`))).toEqual([]);
    await expect(upload("va", "a.pdf")).rejects.toThrow(/row-level security/);
  });

  it("the deal's agent adds a VA, who can then open the deal and upload and share documents", async () => {
    expect(await addKeep("agent", U.va)).toEqual([{ r: "va" }]);
    expect(await as("va", (q) => q<{ id: string }>(`select id from deals`))).toEqual([{ id: DEAL }]);
    await upload("va", "rpa.pdf");
    await docRow("va", "rpa.pdf");
    await docRow("va", "shared.pdf", true);
    // Sharing (moving a file to the seller's folder) is an update the VA may make.
    await t.query(`insert into deal_documents (deal_id, path, file_name, size_bytes, content_type, uploaded_by) values ($1, $2, 'tds.pdf', 10, 'application/pdf', $3)`, [DEAL, `deal/${DEAL}/staff/tds.pdf`, U.va]);
    expect(await as("va", (q) => q(`update deal_documents set shared = true, path = $1 returning id`, [`deal/${DEAL}/tds.pdf`]))).toHaveLength(1);
    // The seller sees only the shared one.
    await t.query(`insert into storage.objects (bucket_id, name) values ('deal-docs', $1)`, [`deal/${DEAL}/shared.pdf`]);
    expect(await as("seller", (q) => q<{ name: string }>(`select name from storage.objects where bucket_id = 'deal-docs' order by name`))).toEqual([
      { name: `deal/${DEAL}/shared.pdf` },
    ]);
    // Still not the other deal.
    await expect(upload("va", "x.pdf", DEAL2)).rejects.toThrow(/row-level security/);
  });

  it("an admin adds a TC and another agent; roles follow their staff role", async () => {
    expect(await addKeep("admin", U.tc)).toEqual([{ r: "tc" }]);
    expect(await addKeep("admin", U.agent2)).toEqual([{ r: "agent" }]);
    expect(await t.query(`select profile_id, member_role from deal_members where member_role <> 'seller' order by member_role`)).toEqual([
      { profile_id: U.agent2, member_role: "agent" },
      { profile_id: U.tc, member_role: "tc" },
    ]);
  });

  it("records the change and tells the person added", async () => {
    await addKeep("agent", U.va);
    expect(await t.query(`select actor_id, action, ref_table, ref_id, detail from staff_audit`)).toEqual([
      { actor_id: U.agent, action: "deal_staff_added", ref_table: "deals", ref_id: DEAL, detail: { profile: U.va, as: "va" } },
    ]);
    expect(await as("va", (q) => q(`select kind, title, ref_table, ref_id from staff_notifications`))).toEqual([
      { kind: "deal_added", title: "You were added to 1 Fixture Way, Belmont", ref_table: "deals", ref_id: DEAL },
    ]);
  });

  it("only an admin or the deal's agent can change the team", async () => {
    await addKeep("agent", U.va);
    for (const who of ["va", "agent2", "seller", "buyer"] as const) {
      await expect(add(who, U.tc)).rejects.toThrow(/not_allowed/);
      await expect(remove(who, U.va)).rejects.toThrow(/not_allowed/);
    }
    await expect(add("anon", U.tc)).rejects.toThrow(/permission denied/);
  });

  it("refuses non-staff, admins, the deal's agent and duplicates", async () => {
    await expect(add("agent", U.seller)).rejects.toThrow(/not_staff/);
    await expect(add("agent", U.buyer)).rejects.toThrow(/not_staff/);
    await expect(add("agent", U.admin)).rejects.toThrow(/has_every_deal/);
    await expect(add("admin", U.agent)).rejects.toThrow(/already_on_deal/);
    await addKeep("agent", U.va);
    await expect(add("agent", U.va)).rejects.toThrow(/already_on_deal/);
  });

  it("removing takes the deal away; their uploads stay; a seller can't be removed here", async () => {
    await addKeep("agent", U.va);
    await t.query(`insert into deal_documents (deal_id, path, file_name, size_bytes, content_type, uploaded_by) values ($1, $2, 'rpa.pdf', 10, 'application/pdf', $3)`, [DEAL, `deal/${DEAL}/staff/rpa.pdf`, U.va]);
    await removeKeep("agent", U.va);
    expect(await as("va", (q) => q(`select id from deals`))).toEqual([]);
    expect(await t.query(`select file_name from deal_documents`)).toEqual([{ file_name: "rpa.pdf" }]);
    expect(await t.query(`select action from staff_audit order by id`)).toEqual([{ action: "deal_staff_added" }, { action: "deal_staff_removed" }]);
    await expect(remove("agent", U.seller)).rejects.toThrow(/not_on_deal/);
    await expect(remove("agent", U.va)).rejects.toThrow(/not_on_deal/);
  });

  it("staff rows can't be written directly any more; seller rows still can", async () => {
    await expect(as("agent", (q) => q(`insert into deal_members (deal_id, profile_id, member_role) values ($1, $2, 'va')`, [DEAL, U.va]))).rejects.toThrow(/row-level security/);
    await addKeep("agent", U.va);
    expect(await as("agent", (q) => q(`delete from deal_members where profile_id = $1 returning profile_id`, [U.va]))).toEqual([]);
    expect(await as("agent", (q) => q(`update deal_members set member_role = 'seller' where profile_id = $1 returning profile_id`, [U.va]))).toEqual([]);
    // The VA, now on the deal, can't add someone else by writing the table.
    await expect(as("va", (q) => q(`insert into deal_members (deal_id, profile_id, member_role) values ($1, $2, 'tc')`, [DEAL, U.tc]))).rejects.toThrow(/row-level security/);
    // "Give seller access" still works for staff with the deal (an upsert, as the console does).
    expect(
      await as("agent", (q) => q(`insert into deal_members (deal_id, profile_id, member_role) values ($1, $2, 'seller') on conflict (deal_id, profile_id) do update set member_role = excluded.member_role returning profile_id`, [DEAL, U.seller])),
    ).toEqual([{ profile_id: U.seller }]);
    expect(await as("agent", (q) => q(`delete from deal_members where profile_id = $1 returning profile_id`, [U.seller]))).toEqual([{ profile_id: U.seller }]);
    // Upserting a staff member as a seller doesn't turn their row into one.
    await expect(
      as("agent", (q) => q(`insert into deal_members (deal_id, profile_id, member_role) values ($1, $2, 'seller') on conflict (deal_id, profile_id) do update set member_role = excluded.member_role`, [DEAL, U.va])),
    ).rejects.toThrow(/row-level security/);
  });

  it("the functions aren't callable signed out", async () => {
    for (const fn of ["can_manage_deal_team(uuid)", "add_deal_staff(uuid, uuid)", "remove_deal_staff(uuid, uuid)"]) {
      expect(await t.query(`select has_function_privilege('anon', 'public.${fn}', 'execute') as ok`)).toEqual([{ ok: false }]);
    }
  });
});
