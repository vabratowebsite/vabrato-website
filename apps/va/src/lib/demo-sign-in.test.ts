import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { UserRole } from "@vabrato/db";
import { hashDemoKey } from "@vabrato/lib";
import { demoAccounts, demoOpen, demoSignIn, type DemoService, type DemoSession } from "./demo-sign-in";

// Demo sign-in (temporary, 0052): what the console does with the private
// link's cookie. The service client here is an in-memory stand-in for the
// 0052 functions and Supabase Auth's admin API. Fictional people.

const KEY = "k".repeat(43); // the current link's key, as the cookie holds it
const OLD_KEY = "o".repeat(43); // a link that was replaced or turned off
const TOKEN = "ab".repeat(28); // the shape of Supabase's hashed token
const SITE = "https://site.test/";

type Listed = { key: string; label: string; role: UserRole; email: string };
const LISTED: Listed[] = [
  { key: "owner", label: "Owner", role: "admin", email: "owner@example.test" },
  { key: "agent", label: "Agent", role: "agent", email: "agent@example.test" },
  { key: "va", label: "VA", role: "va", email: "va@example.test" },
  { key: "seller", label: "Seller", role: "seller", email: "seller@example.test" },
  { key: "buyer", label: "Buyer", role: "buyer", email: "buyer@example.test" },
];

let HASH = "";
beforeAll(async () => {
  HASH = await hashDemoKey(KEY);
});

// What the console writes to its log, kept out of the test output and checked below.
let logged: string[] = [];
beforeEach(() => {
  logged = [];
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => void logged.push(args.map(String).join(" ")));
});
afterEach(() => vi.restoreAllMocks());

type Opts = {
  /** null = demo sign-in is off. */
  hash?: string | null;
  rpcFails?: string;
  link?: { hashed_token: string; verification_type: string } | "refused";
  otpFails?: boolean;
};

function setup(opts: Opts = {}) {
  const current = opts.hash === undefined ? HASH : opts.hash;
  const rpcCalls: string[] = [];
  const emails: string[] = [];
  const otps: unknown[] = [];
  let sessions = 0;

  const service: DemoService = {
    rpc(fn, args = {}) {
      rpcCalls.push(fn);
      if (opts.rpcFails === fn) return Promise.resolve({ data: null, error: { message: "boom" } });
      const open = current !== null && args.p_key_hash === current;
      if (fn === "demo_login_open") return Promise.resolve({ data: open, error: null });
      if (fn === "demo_login_accounts") return Promise.resolve({ data: open ? LISTED.map(({ key, label, role }) => ({ key, label, role })) : [], error: null });
      if (fn === "demo_login_target") {
        const hit = open ? LISTED.find((a) => a.key === args.p_key) : undefined;
        return Promise.resolve({ data: hit ? [{ email: hit.email, role: hit.role }] : [], error: null });
      }
      return Promise.resolve({ data: null, error: { message: `no function ${fn}` } });
    },
    auth: {
      admin: {
        async generateLink({ email }) {
          emails.push(email);
          if (opts.link === "refused") return { data: { properties: null }, error: { message: "refused" } };
          return { data: { properties: opts.link ?? { hashed_token: TOKEN, verification_type: "magiclink" } }, error: null };
        },
      },
    },
  };

  const session = async (): Promise<DemoSession> => {
    sessions += 1;
    return {
      auth: {
        async verifyOtp(params) {
          otps.push(params);
          return { error: opts.otpFails ? { message: "expired" } : null };
        },
      },
    };
  };

  const signIn = (cookie: string | undefined, key: unknown, over: { siteUrl?: string | undefined; service?: DemoService | null } = {}) =>
    demoSignIn({ service: "service" in over ? (over.service ?? null) : service, session, siteUrl: "siteUrl" in over ? over.siteUrl : SITE }, cookie, key);

  return { service, signIn, rpcCalls, emails, otps, sessions: () => sessions };
}

describe("demo sign-in on the console", () => {
  it("is locked without a cookie, with a malformed one, or with an old link", async () => {
    for (const cookie of [undefined, "", "short", `${KEY}x`, OLD_KEY]) {
      const t = setup();
      expect(await demoOpen(t.service, cookie)).toBe(false);
      expect(await demoAccounts(t.service, cookie)).toBeNull();
      expect(await t.signIn(cookie, "owner")).toEqual({ kind: "locked" });
      expect(t.emails).toEqual([]);
      expect(t.otps).toEqual([]);
      expect(t.sessions()).toBe(0);
    }
  });

  it("does not ask the database about a cookie that cannot be a key", async () => {
    const t = setup();
    for (const cookie of [undefined, "", "short", `${KEY}x`]) await t.signIn(cookie, "owner");
    expect(t.rpcCalls).toEqual([]);
  });

  it("is locked when demo sign-in is off, even for a device that was unlocked", async () => {
    const t = setup({ hash: null });
    expect(await demoOpen(t.service, KEY)).toBe(false);
    expect(await demoAccounts(t.service, KEY)).toBeNull();
    expect(await t.signIn(KEY, "owner")).toEqual({ kind: "locked" });
    expect(t.emails).toEqual([]);
  });

  it("is locked where the deployment has no service key, or the database refuses", async () => {
    const t = setup();
    expect(await demoOpen(null, KEY)).toBe(false);
    expect(await demoAccounts(null, KEY)).toBeNull();
    expect(await t.signIn(KEY, "owner", { service: null })).toEqual({ kind: "locked" });

    const broken = setup({ rpcFails: "demo_login_open" });
    expect(await demoOpen(broken.service, KEY)).toBe(false);
    expect(await demoAccounts(broken.service, KEY)).toBeNull();
    expect(await broken.signIn(KEY, "owner")).toEqual({ kind: "locked" });
    expect(broken.emails).toEqual([]);
  });

  it("lists the accounts for an unlocked device", async () => {
    const t = setup();
    expect(await demoOpen(t.service, KEY)).toBe(true);
    expect(await demoAccounts(t.service, KEY)).toEqual([
      { key: "owner", label: "Owner", role: "admin" },
      { key: "agent", label: "Agent", role: "agent" },
      { key: "va", label: "VA", role: "va" },
      { key: "seller", label: "Seller", role: "seller" },
      { key: "buyer", label: "Buyer", role: "buyer" },
    ]);
    const noList = setup({ rpcFails: "demo_login_accounts" });
    expect(await demoAccounts(noList.service, KEY)).toEqual([]);
  });

  it("signs a staff account in on the console", async () => {
    for (const key of ["owner", "agent", "va"]) {
      const t = setup();
      expect(await t.signIn(KEY, key)).toEqual({ kind: "console" });
      expect(t.otps).toEqual([{ token_hash: TOKEN, type: "magiclink" }]);
      expect(t.sessions()).toBe(1);
    }
  });

  it("sends a member to the website with the token, and sets no console session", async () => {
    for (const key of ["seller", "buyer"]) {
      const t = setup();
      expect(await t.signIn(KEY, key)).toEqual({ kind: "website", url: `https://site.test/auth/demo?token_hash=${TOKEN}&type=magiclink` });
      expect(t.otps).toEqual([]);
      expect(t.sessions()).toBe(0);
    }
  });

  it("fails cleanly for an unknown account or when Supabase refuses", async () => {
    const unknown = setup();
    for (const key of ["nobody", "", "OWNER", "owner ", 42, null, undefined, ["owner"], { key: "owner" }]) {
      expect(await unknown.signIn(KEY, key)).toEqual({ kind: "failed" });
    }
    expect(unknown.emails).toEqual([]);
    expect(unknown.otps).toEqual([]);

    const noTarget = setup({ rpcFails: "demo_login_target" });
    expect(await noTarget.signIn(KEY, "owner")).toEqual({ kind: "failed" });
    expect(noTarget.emails).toEqual([]);

    const refused = setup({ link: "refused" });
    expect(await refused.signIn(KEY, "owner")).toEqual({ kind: "failed" });
    expect(refused.otps).toEqual([]);

    const expired = setup({ otpFails: true });
    expect(await expired.signIn(KEY, "owner")).toEqual({ kind: "failed" });
    expect(expired.otps).toHaveLength(1);
  });

  it("fails rather than pass on a token that is not the kind it asked for", async () => {
    for (const link of [
      { hashed_token: `pkce_${TOKEN}`, verification_type: "magiclink" },
      { hashed_token: TOKEN, verification_type: "recovery" },
      { hashed_token: "", verification_type: "magiclink" },
    ]) {
      const t = setup({ link });
      expect(await t.signIn(KEY, "owner")).toEqual({ kind: "failed" });
      expect(await t.signIn(KEY, "seller")).toEqual({ kind: "failed" });
      expect(t.otps).toEqual([]);
    }
  });

  it("fails for a member, without asking for a token, when the website's address is not set", async () => {
    for (const siteUrl of [undefined, "", "site.test"]) {
      const t = setup();
      expect(await t.signIn(KEY, "seller", { siteUrl })).toEqual({ kind: "failed" });
      expect(t.emails).toEqual([]);
      // Staff do not need the website.
      expect(await t.signIn(KEY, "owner", { siteUrl })).toEqual({ kind: "console" });
    }
  });

  it("logs which step failed, and never a key, hash, token or email", async () => {
    await setup({ rpcFails: "demo_login_target" }).signIn(KEY, "owner");
    await setup({ link: "refused" }).signIn(KEY, "owner");
    await setup({ link: { hashed_token: `pkce_${TOKEN}`, verification_type: "magiclink" } }).signIn(KEY, "seller");
    await setup({ otpFails: true }).signIn(KEY, "owner");
    await setup().signIn(KEY, "seller", { siteUrl: undefined });
    await setup().signIn(KEY, "nobody");
    expect(logged).toHaveLength(6);
    const all = logged.join("\n");
    expect(all).toMatch(/account|token|session|website address/);
    for (const secret of [KEY, HASH, TOKEN, "example.test", "@"]) expect(all).not.toContain(secret);
  });

  it("never asks for a token for an email that is not on the list", async () => {
    const t = setup();
    for (const key of ["owner", "nobody", "seller", "x' or '1'='1", "buyer"]) await t.signIn(KEY, key);
    expect(t.emails).toEqual(["owner@example.test", "seller@example.test", "buyer@example.test"]);
  });
});

// Seen in a real run: Next sends a page's own title with the "not found"
// answer, and a false prop is written into the page source. Neither may tell
// a locked device that demo sign-in exists.
describe("what a locked device can read in the page source", () => {
  const read = (path: string) => readFileSync(fileURLToPath(new URL(`../app/${path}`, import.meta.url)), "utf8");

  it("the demo page has no title of its own", () => {
    expect(read("demo/page.tsx")).not.toMatch(/export (const metadata|(async )?function generateMetadata)/);
  });

  it("the sign-in page passes the demo link on only when the device is unlocked", () => {
    expect(read("login/page.tsx")).toMatch(/return demo \? <LoginForm demo \/> : <LoginForm \/>;/);
  });
});
