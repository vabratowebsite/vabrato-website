import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashDemoKey } from "@vabrato/lib";

// Demo sign-in (temporary, 0052): the console's server actions, against
// in-memory stand-ins for the browser's cookies, the 0052 functions and
// Supabase Auth. The rules themselves are tested in packages/db. Fictional
// people.

const KEY = "k".repeat(43);
const TOKEN = "ab".repeat(28);
const LISTED = [
  { key: "owner", label: "Owner", role: "admin", email: "owner@example.test" },
  { key: "seller", label: "Seller", role: "seller", email: "seller@example.test" },
];

let HASH = "";
/** The current link's hash in the database; null = off. */
let current: string | null = null;
/** This browser's cookies. */
let jar = new Map<string, string>();
let linkEmails: string[] = [];
let otps: unknown[] = [];
let mlsChecks: unknown[] = [];

const service = {
  rpc: async (fn: string, args: { p_key_hash?: string; p_key?: string } = {}) => {
    const open = current !== null && args.p_key_hash === current;
    if (fn === "demo_login_open") return { data: open, error: null };
    if (fn === "demo_login_target") {
      const hit = open ? LISTED.find((a) => a.key === args.p_key) : undefined;
      return { data: hit ? [{ email: hit.email, role: hit.role }] : [], error: null };
    }
    return { data: null, error: { message: `no function ${fn}` } };
  },
  auth: {
    admin: {
      generateLink: async ({ email }: { email: string }) => {
        linkEmails.push(email);
        return { data: { properties: { hashed_token: TOKEN, verification_type: "magiclink" } }, error: null };
      },
    },
  },
};

/** The signed-in browser's own client. */
const session = {
  auth: {
    verifyOtp: async (params: unknown) => {
      otps.push(params);
      return { error: null };
    },
  },
};

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/lib/supabase-server", () => ({ supabaseServer: async () => session }));
vi.mock("@/lib/mls-access", () => ({
  verifyMlsAccess: async (client: unknown) => {
    mlsChecks.push(client);
  },
}));
vi.mock("@vabrato/lib", async (orig) => ({ ...(await orig<typeof import("@vabrato/lib")>()), createServiceSupabase: () => service }));

beforeAll(async () => {
  HASH = await hashDemoKey(KEY);
});
beforeEach(() => {
  current = HASH;
  jar = new Map([["vabrato_demo", KEY]]);
  linkEmails = [];
  otps = [];
  mlsChecks = [];
  vi.stubEnv("PUBLIC_SITE_URL", "https://site.test/");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const tap = async (account: string) => {
  const { demoSignInAction } = await import("./demo-actions");
  const form = new FormData();
  form.set("account", account);
  return demoSignInAction(form);
};

describe("demoSignInAction", () => {
  it("answers not found on a device that is not unlocked", async () => {
    jar.clear();
    await expect(tap("owner")).rejects.toThrow("NOT_FOUND");
    jar.set("vabrato_demo", "o".repeat(43)); // an old link
    await expect(tap("owner")).rejects.toThrow("NOT_FOUND");
    current = null; // turned off
    jar.set("vabrato_demo", KEY);
    await expect(tap("owner")).rejects.toThrow("NOT_FOUND");
    expect(linkEmails).toEqual([]);
    expect(otps).toEqual([]);
  });

  it("goes back to the page with a message when the sign-in fails", async () => {
    await expect(tap("nobody")).rejects.toThrow("REDIRECT /demo?error=1");
    expect(otps).toEqual([]);
    expect(mlsChecks).toEqual([]);
  });

  it("signs staff in here, runs the MLS access check on that session, and opens the console", async () => {
    await expect(tap("owner")).rejects.toThrow(/^REDIRECT \/$/);
    expect(linkEmails).toEqual(["owner@example.test"]);
    expect(otps).toEqual([{ token_hash: TOKEN, type: "magiclink" }]);
    expect(mlsChecks).toEqual([session]);
  });

  it("sends a member to the website's sign-in address, with no console session", async () => {
    await expect(tap("seller")).rejects.toThrow(`REDIRECT https://site.test/auth/demo?token_hash=${TOKEN}&type=magiclink`);
    expect(otps).toEqual([]);
    expect(mlsChecks).toEqual([]);
  });

  it("fails for a member when the website's address is not set", async () => {
    vi.stubEnv("PUBLIC_SITE_URL", "");
    await expect(tap("seller")).rejects.toThrow("REDIRECT /demo?error=1");
    expect(linkEmails).toEqual([]);
  });
});
