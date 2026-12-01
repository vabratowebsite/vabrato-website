import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./harness";

// import/2026-12-01-live-site-content.sql: the one-off import of the
// testimonials, videos and agent profiles published on www.vabrato.com. The
// copy is public text from the live site, not test data.

const IMPORT = readFileSync(
  join(__dirname, "..", "import", "2026-12-01-live-site-content.sql"),
  "utf8",
);

describe("live site content import", () => {
  let t: TestDb;

  beforeAll(async () => {
    t = await createTestDb();
    // A placeholder row of each kind, as on the hosted project today (the
    // migrations already add placeholder profiles for Mark and Viv).
    await t.exec(`
      insert into testimonials (author_display, quote, source, published, is_placeholder, permission_confirmed) values ('PLACEHOLDER A.', 'Placeholder.', 'x', true, true, true);
      insert into videos (title, youtube_id, published, is_placeholder) values ('Placeholder', 'aaaaaaaaaaa', true, true);
      insert into posts (slug, title, published, published_at, is_placeholder) values ('placeholder-post', 'PLACEHOLDER', true, now(), true);
    `);
    await t.exec(IMPORT);
  });
  afterAll(async () => t?.close());

  const count = async (sql: string) => Number((await t.query<{ n: number }>(sql))[0]!.n);

  it("unpublishes placeholders", async () => {
    expect(
      await count(`select count(*) n from testimonials where is_placeholder and published`),
    ).toBe(0);
    expect(await count(`select count(*) n from videos where is_placeholder and published`)).toBe(0);
    expect(await count(`select count(*) n from posts where is_placeholder and published`)).toBe(0);
  });

  it("adds the live testimonials, videos and six agents", async () => {
    expect(
      await count(`select count(*) n from testimonials where published and not is_placeholder`),
    ).toBe(97);
    expect(
      await count(`select count(*) n from videos where published and not is_placeholder`),
    ).toBe(26);
    expect(
      await count(`select count(*) n from agent_profiles where published and not is_placeholder`),
    ).toBe(6);
    const mark = (
      await t.query<{ title: string; license_number: string; skills: unknown[] }>(
        `select title, license_number, skills from agent_profiles where slug = 'mark-martinho'`,
      )
    )[0]!;
    expect(mark.title).toBe("Broker, J.D., General Contractor");
    expect(mark.license_number).toBe("01372898");
    expect(mark.skills).toHaveLength(5);
  });

  it("keeps the home page order (Paul D. first, the Palo Alto video first)", async () => {
    expect(
      (
        await t.query<{ a: string }>(
          `select author_display a from testimonials where published order by sort limit 1`,
        )
      )[0]!.a,
    ).toBe("Paul D.");
    expect(
      (
        await t.query<{ y: string }>(
          `select youtube_id y from videos where published order by sort limit 1`,
        )
      )[0]!.y,
    ).toBe("AdymQYFf74Y");
  });

  it("is safe to run twice", async () => {
    await t.exec(IMPORT);
    expect(
      await count(`select count(*) n from testimonials where published and not is_placeholder`),
    ).toBe(97);
    expect(
      await count(`select count(*) n from videos where published and not is_placeholder`),
    ).toBe(26);
  });

  it("is readable by the public through RLS", async () => {
    const n = await t.as(
      "anon",
      null,
      async (q) => (await q<{ n: number }>(`select count(*) n from testimonials`))[0]!.n,
    );
    expect(Number(n)).toBe(97);
    const agents = await t.as("anon", null, async (q) =>
      q<{ slug: string }>(`select slug from agent_profiles order by sort`),
    );
    expect(agents.map((a) => a.slug)).toEqual([
      "mark-martinho",
      "viv-kelvin",
      "shermaine-benolirao",
      "cedrick-velasco",
      "connie-gravagno",
      "rachanee-munar",
    ]);
  });
});
