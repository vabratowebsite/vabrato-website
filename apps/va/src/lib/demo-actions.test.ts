import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashDemoKey, isDemoKey } from "@vabrato/lib";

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
/** Who is signed in to the console (Settings actions). */
let me: { id: string; role: string } | null = null;
/** What set_demo_login was called with, as the signed-in person. */
let setCalls: { p_key_hash: string | null }[] = [];
/** The message the database answers set_demo_login with; null = it saves. */
let databaseError: string | null = null;
let cookieSets: { name: string; value: string; options: unknown }[] = [];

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
  rpc: async (fn: string, args: { p_key_hash: string | null }) => {
    if (fn !== "set_demo_login") return { error: { message: `no function ${fn}` } };
    if (databaseError) return { error: { message: databaseError } };
    setCalls.push(args);
    current = args.p_key_hash;
    return { error: null };
  },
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
    set: (name: string, value: string, options: unknown) => {
      jar.set(name, value);
      cookieSets.push({ name, value, options });
    },
    delete: (name: string) => void jar.delete(name),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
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
vi.mock("@vabrato/lib", async (orig) => ({ ...(await orig<typeof import("@vabrato/lib")>()), createServiceSupabase: () => service, getProfile: async () => me }));

beforeAll(async () => {
  HASH = await hashDemoKey(KEY);
});
beforeEach(() => {
  current = HASH;
  jar = new Map([["vabrato_demo", KEY]]);
  linkEmails = [];
  otps = [];
  mlsChecks = [];
  me = { id: "a1000000-0000-4000-8000-0000000052a1", role: "admin" };
  setCalls = [];
  databaseError = null;
  cookieSets = [];
  vi.stubEnv("PUBLIC_SITE_URL", "https://site.test/");
  vi.stubEnv("CONSOLE_URL", "https://console.test/");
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

describe("createDemoLinkAction", () => {
  const create = async () => (await import("./demo-actions")).createDemoLinkAction({ error: null });
  const keyOf = (link: string | undefined) => (link ?? "").split("/").pop() ?? "";

  beforeEach(() => {
    current = null; // off
    jar.clear();
  });

  it("creates a link whose hash, not key, goes to the database", async () => {
    const result = await create();
    expect(result.error).toBeNull();
    expect(result.link).toMatch(/^https:\/\/console\.test\/demo\/unlock\/[A-Za-z0-9_-]{43}$/);
    const key = keyOf(result.link);
    expect(isDemoKey(key)).toBe(true);

    expect(setCalls).toHaveLength(1);
    const hash = setCalls[0]!.p_key_hash;
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(key);
    expect(hash).toBe(await hashDemoKey(key));
    expect(JSON.stringify(setCalls)).not.toContain(key);
  });

  it("unlocks this browser too, with a 30-day http-only cookie", async () => {
    const result = await create();
    expect(cookieSets).toEqual([
      { name: "vabrato_demo", value: keyOf(result.link), options: { httpOnly: true, secure: false, sameSite: "lax", path: "/", maxAge: 2592000 } },
    ]);
    vi.stubEnv("NODE_ENV", "production");
    await create();
    expect(cookieSets[1]!.options).toMatchObject({ secure: true });
  });

  it("makes a different link every time, and the new one replaces the old", async () => {
    const first = keyOf((await create()).link);
    const second = keyOf((await create()).link);
    expect(second).not.toBe(first);
    expect(current).toBe(await hashDemoKey(second));
    expect(jar.get("vabrato_demo")).toBe(second);
  });

  it("returns no link when the database refuses", async () => {
    databaseError = "admin_only";
    expect(await create()).toEqual({ error: "Only an admin can do this." });
    databaseError = "Could not find the function public.set_demo_login(p_key_hash) in the schema cache";
    expect(await create()).toEqual({ error: "That didn't save. Please try again." });
    expect(cookieSets).toEqual([]);
    expect(current).toBeNull();
  });

  it("is for admins: other staff are refused before the database is asked, and anyone else is stopped", async () => {
    me = { id: "c1000000-0000-4000-8000-0000000052c1", role: "agent" };
    expect(await create()).toEqual({ error: "Only an admin can do this." });
    me = { id: "e1000000-0000-4000-8000-0000000052e1", role: "seller" };
    await expect(create()).rejects.toThrow("Staff only");
    me = null;
    await expect(create()).rejects.toThrow("Staff only");
    expect(setCalls).toEqual([]);
    expect(cookieSets).toEqual([]);
  });
});

describe("turnOffDemoAction", () => {
  const turnOff = async () => (await import("./demo-actions")).turnOffDemoAction({ error: null });

  it("turning off clears the link in the database and this browser's cookie", async () => {
    expect(await turnOff()).toEqual({ error: null, ok: "Demo sign-in is off. Every demo link has stopped working." });
    expect(setCalls).toEqual([{ p_key_hash: null }]);
    expect(current).toBeNull();
    expect(jar.has("vabrato_demo")).toBe(false);
  });

  it("changes nothing when the database refuses, or for someone who is not an admin", async () => {
    databaseError = "admin_only";
    expect(await turnOff()).toEqual({ error: "Only an admin can do this." });
    databaseError = null;
    me = { id: "c1000000-0000-4000-8000-0000000052c1", role: "va" };
    expect(await turnOff()).toEqual({ error: "Only an admin can do this." });
    expect(setCalls).toEqual([]);
    expect(current).toBe(HASH);
    expect(jar.get("vabrato_demo")).toBe(KEY);
  });
});
