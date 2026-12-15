import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, createUser, type Query, type TestDb } from "./harness";

// 0052 (temporary, removed before launch): demo sign-in. A private link
// (only its hash is stored) opens a list of demo accounts, one per role, that
// the console may sign a browser into. The link checks run as the service
// role only; an admin turns it on, replaces the link and turns it off, and
// every change is audited. Fictional people.

const U = {
  admin: "a1000000-0000-4000-8000-0000000052a1",
  agent: "c1000000-0000-4000-8000-0000000052c1",
  va: "c3000000-0000-4000-8000-0000000052c3",
  seller: "e1000000-0000-4000-8000-0000000052e1",
  seller2: "e2000000-0000-4000-8000-0000000052e2",
  buyer: "f1000000-0000-4000-8000-0000000052f1",
  // A seeded demo person (seed-demo.ts ids start de300000-): never a demo sign-in.
  fictional: "de300000-0000-4000-8000-000000005201",
} as const;
type Who = keyof typeof U | "anon";

const H1 = "a".repeat(64);
const H2 = "b".repeat(64);
const LISTED = ["owner", "agent", "va", "seller", "buyer"];

describe("demo sign-in (0052)", () => {
  let t: TestDb;
  const as = <T>(who: Who, fn: (q: Query) => Promise<T>) => t.as(who === "anon" ? "anon" : "authenticated", who === "anon" ? null : U[who], fn);
  const service = <T>(fn: (q: Query) => Promise<T>) => t.as("service_role", null, fn);
  // as() rolls back; this keeps the change, made with the person's id (as the console does).
  const keep = async <R>(who: keyof typeof U, sql: string, params: unknown[] = []) => {
    await t.query(`select set_config('request.jwt.claim.sub', $1, false)`, [U[who]]);
    try {
      return await t.query<R>(sql, params);
    } finally {
      await t.query(`select set_config('request.jwt.claim.sub', '', false)`);
    }
  };
  const setLink = (hash: string | null) => keep("admin", `select public.set_demo_login($1)`, [hash]);
  const open = (hash: string | null) => service(async (q) => (await q<{ r: boolean }>(`select public.demo_login_open($1) as r`, [hash]))[0]!.r);
  const accounts = (hash: string) => service((q) => q<{ key: string; label: string; role: string }>(`select * from public.demo_login_accounts($1)`, [hash]));
  const target = (hash: string, key: string) => service((q) => q<{ email: string; role: string }>(`select * from public.demo_login_target($1, $2)`, [hash, key]));
  const isDemo = (who: Who) => as(who, async (q) => (await q<{ r: boolean }>(`select public.is_demo_login() as r`))[0]!.r);

  beforeAll(async () => {
    t = await createTestDb();
    await createUser(t, U.admin, { role: "admin" });
    await createUser(t, U.agent, { role: "agent" });
    await createUser(t, U.va, { role: "va" });
    await createUser(t, U.seller, { role: "seller", email: "seller.fixture@example.test" });
    await createUser(t, U.seller2, { role: "seller" });
    await createUser(t, U.buyer);
    await createUser(t, U.fictional);
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await t.exec(`update demo_login_gate set key_hash = null, updated_by = null where singleton; delete from demo_logins; delete from staff_audit;`);
    await t.query(`update profiles set role = 'seller' where id = $1`, [U.seller2]);
    await t.query(
      `insert into demo_logins (key, profile_id, label, sort) values ('owner', $1, 'Owner', 10), ('agent', $2, 'Agent', 20), ('va', $3, 'VA', 30), ('seller', $4, 'Seller', 50), ('buyer', $5, 'Buyer', 60)`,
      [U.admin, U.agent, U.va, U.seller, U.buyer],
    );
  });

  it("is off until an admin sets a link", async () => {
    expect(await open(H1)).toBe(false);
    expect(await accounts(H1)).toEqual([]);
    expect(await isDemo("buyer")).toBe(false);
  });

  it("only an admin can turn it on, replace the link or turn it off", async () => {
    for (const who of ["agent", "va", "seller", "buyer"] as const) {
      await expect(as(who, (q) => q(`select public.set_demo_login($1)`, [H1]))).rejects.toThrow(/admin_only/);
      await expect(as(who, (q) => q(`select public.set_demo_login(null)`))).rejects.toThrow(/admin_only/);
    }
    await expect(as("anon", (q) => q(`select public.set_demo_login($1)`, [H1]))).rejects.toThrow(/permission denied/);
    await expect(as("admin", (q) => q(`select public.set_demo_login($1)`, [H1]))).resolves.toHaveLength(1);
    await expect(as("admin", (q) => q(`select public.set_demo_login(null)`))).resolves.toHaveLength(1);
    for (const bad of ["xyz", "A".repeat(64), "a".repeat(63), ""]) {
      await expect(as("admin", (q) => q(`select public.set_demo_login($1)`, [bad]))).rejects.toThrow(/bad_key/);
    }
  });

  it("opens for the current link only", async () => {
    await setLink(H1);
    expect(await open(H1)).toBe(true);
    expect(await open(H2)).toBe(false);
    expect(await open(null)).toBe(false);
    await setLink(H2);
    expect(await open(H1)).toBe(false);
    expect(await open(H2)).toBe(true);
    await setLink(null);
    expect(await open(H2)).toBe(false);
    expect(await open(null)).toBe(false);
  });

  it("lists and targets accounts only through an open link", async () => {
    await setLink(H1);
    expect(await accounts(H1)).toEqual([
      { key: "owner", label: "Owner", role: "admin" },
      { key: "agent", label: "Agent", role: "agent" },
      { key: "va", label: "VA", role: "va" },
      { key: "seller", label: "Seller", role: "seller" },
      { key: "buyer", label: "Buyer", role: "buyer" },
    ]);
    expect(await accounts(H2)).toEqual([]);
    expect(await target(H1, "seller")).toEqual([{ email: "seller.fixture@example.test", role: "seller" }]);
    expect(await target(H1, "nobody")).toEqual([]);
    expect(await target(H2, "seller")).toEqual([]);
  });

  it("keeps the tables and the link functions away from the API roles", async () => {
    await setLink(H1);
    for (const who of ["anon", "buyer", "agent", "admin"] as const) {
      await expect(as(who, (q) => q(`select * from demo_login_gate`))).rejects.toThrow(/permission denied/);
      await expect(as(who, (q) => q(`select * from demo_logins`))).rejects.toThrow(/permission denied/);
      await expect(as(who, (q) => q(`insert into demo_logins (key, profile_id, label) values ('x', $1, 'X')`, [U.seller2]))).rejects.toThrow(/permission denied/);
      await expect(as(who, (q) => q(`select public.demo_login_open($1)`, [H1]))).rejects.toThrow(/permission denied/);
      await expect(as(who, (q) => q(`select * from public.demo_login_accounts($1)`, [H1]))).rejects.toThrow(/permission denied/);
      await expect(as(who, (q) => q(`select * from public.demo_login_target($1, 'owner')`, [H1]))).rejects.toThrow(/permission denied/);
      await expect(as(who, (q) => q(`select * from public.demo_login_fill()`))).rejects.toThrow(/permission denied/);
    }
  });

  it("fill lists the one account per role and reports the rest", async () => {
    await t.exec(`delete from demo_logins`);
    const fill = () => t.query<{ key: string; outcome: string }>(`select * from public.demo_login_fill()`);
    const outcome = (rows: { key: string; outcome: string }[]) => Object.fromEntries(rows.map((r) => [r.key, r.outcome]));
    const keys = async () => (await t.query<{ key: string }>(`select key from demo_logins order by sort`)).map((r) => r.key);

    // Two sellers: nobody is guessed. The seeded demo person is not counted as a buyer.
    expect(outcome(await fill())).toEqual({ owner: "listed", agent: "listed", va: "listed", tc: "none", seller: "several", buyer: "listed", both: "none" });
    expect(await keys()).toEqual(["owner", "agent", "va", "buyer"]);
    expect(await t.query(`select 1 from demo_logins where profile_id = $1`, [U.fictional])).toEqual([]);

    // One seller left (the other is now the only TC): both are listed. Running it again changes nothing.
    await t.query(`update profiles set role = 'tc' where id = $1`, [U.seller2]);
    expect(outcome(await fill())).toEqual({ owner: "listed", agent: "listed", va: "listed", tc: "listed", seller: "listed", buyer: "listed", both: "none" });
    expect(outcome(await fill())).toEqual({ owner: "listed", agent: "listed", va: "listed", tc: "listed", seller: "listed", buyer: "listed", both: "none" });
    expect(await keys()).toEqual(["owner", "agent", "va", "tc", "seller", "buyer"]);
    expect(await t.query<{ profile_id: string }>(`select profile_id from demo_logins where key in ('seller', 'tc') order by key`)).toEqual([{ profile_id: U.seller }, { profile_id: U.seller2 }]);
  });

  it("fill follows an account whose role changed", async () => {
    // The seller on the list becomes the only TC: one row for that person, under the new role.
    await t.query(`update profiles set role = 'tc' where id = $1`, [U.seller]);
    try {
      const rows = await t.query<{ key: string; outcome: string }>(`select * from public.demo_login_fill()`);
      expect(Object.fromEntries(rows.map((r) => [r.key, r.outcome]))).toMatchObject({ tc: "listed", seller: "listed" });
      expect(await t.query<{ key: string; profile_id: string }>(`select key, profile_id from demo_logins where profile_id in ($1, $2) order by key`, [U.seller, U.seller2])).toEqual([
        { key: "seller", profile_id: U.seller2 },
        { key: "tc", profile_id: U.seller },
      ]);
    } finally {
      await t.query(`update profiles set role = 'seller' where id = $1`, [U.seller]);
    }
  });

  it("tells the website whether the signed-in person is a demo account", async () => {
    expect(await isDemo("buyer")).toBe(false); // off
    await setLink(H1);
    expect(await isDemo("buyer")).toBe(true);
    expect(await isDemo("seller")).toBe(true);
    expect(await isDemo("seller2")).toBe(false); // not on the list
    expect(await isDemo("fictional")).toBe(false);
    await expect(isDemo("anon")).rejects.toThrow(/permission denied/);
    await setLink(null);
    expect(await isDemo("buyer")).toBe(false);
  });

  it("shows status to admins only, and audits each change", async () => {
    const status = (who: Who) => as(who, async (q) => (await q<{ s: { on: boolean; since: string | null; accounts: { key: string; label: string; role: string }[] } }>(`select public.demo_login_status() as s`))[0]!.s);
    expect(await status("admin")).toMatchObject({ on: false, since: null });
    await setLink(H1);
    const s = await status("admin");
    expect(s.on).toBe(true);
    expect(typeof s.since).toBe("string");
    expect(s.accounts.map((a) => a.key)).toEqual(LISTED);
    expect(s.accounts[0]).toEqual({ key: "owner", label: "Owner", role: "admin" });
    expect(JSON.stringify(s)).not.toContain(H1);
    for (const who of ["agent", "va", "seller", "buyer"] as const) await expect(status(who)).rejects.toThrow(/admin_only/);
    await expect(status("anon")).rejects.toThrow(/permission denied/);

    await setLink(H2);
    await setLink(null);
    const audit = await t.query<{ actor_id: string; action: string; ref_table: string; detail: { on: boolean } }>(`select actor_id, action, ref_table, detail from staff_audit order by id`);
    expect(audit).toEqual([
      { actor_id: U.admin, action: "set_demo_login", ref_table: "demo_login_gate", detail: { on: true } },
      { actor_id: U.admin, action: "set_demo_login", ref_table: "demo_login_gate", detail: { on: true } },
      { actor_id: U.admin, action: "set_demo_login", ref_table: "demo_login_gate", detail: { on: false } },
    ]);
    expect(JSON.stringify(audit)).not.toContain(H1);
  });

  it("drops the button when the account is deleted", async () => {
    await setLink(H1);
    await t.db.transaction(async (tx) => {
      await tx.query(`delete from auth.users where id = $1`, [U.buyer]);
      const left = (await tx.query<{ key: string }>(`select key from public.demo_login_accounts($1)`, [H1])).rows.map((r) => r.key);
      expect(left).toEqual(["owner", "agent", "va", "seller"]);
      await tx.rollback();
    });
    expect((await accounts(H1)).map((a) => a.key)).toEqual(LISTED);
  });
});
