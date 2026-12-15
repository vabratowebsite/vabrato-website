import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashDemoKey } from "@vabrato/lib";

// Demo sign-in (temporary, 0052): opening the private link. The service
// client is a stand-in that answers demo_login_open for one current hash.

const KEY = "k".repeat(43);
const WRONG = "w".repeat(43);

let current: string | null = null; // the current link's hash; null = demo sign-in is off
let serviceKey = true; // false = a deployment with no service key (previews)
let asked: string[] = [];
let HASH = "";

vi.mock("@vabrato/lib", async (orig) => ({
  ...(await orig<typeof import("@vabrato/lib")>()),
  createServiceSupabase: () => {
    if (!serviceKey) throw new Error("Invalid server environment");
    return {
      rpc: async (fn: string, args: { p_key_hash: string }) => {
        asked.push(fn);
        return { data: current !== null && args.p_key_hash === current, error: null };
      },
    };
  },
}));

const open = async (key: string) => {
  const { GET } = await import("./route");
  return GET(new Request(`https://console.test/demo/unlock/${key}`), { params: Promise.resolve({ key }) });
};

beforeAll(async () => {
  HASH = await hashDemoKey(KEY);
});
beforeEach(() => {
  current = HASH;
  serviceKey = true;
  asked = [];
});
afterEach(() => vi.unstubAllEnvs());

function expectPrivate(res: Response) {
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(res.headers.get("referrer-policy")).toBe("no-referrer");
}

describe("GET /demo/unlock/[key]", () => {
  it("unlocks this device for 30 days and goes to the demo page", async () => {
    const res = await open(KEY);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://console.test/demo");
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`vabrato_demo=${KEY}`);
    expect(cookie).toMatch(/Max-Age=2592000/i);
    expect(cookie).toMatch(/Path=\/(;|$)/i);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expectPrivate(res);
  });

  it("marks the cookie secure in production", async () => {
    expect((await open(KEY)).headers.get("set-cookie")).not.toMatch(/Secure/i);
    vi.stubEnv("NODE_ENV", "production");
    expect((await open(KEY)).headers.get("set-cookie")).toMatch(/Secure/i);
  });

  it("answers not found for a wrong key, an old link, or when demo sign-in is off", async () => {
    const wrong = await open(WRONG);
    current = null;
    const off = await open(KEY);
    for (const res of [wrong, off]) {
      expect(res.status).toBe(404);
      expect(await res.text()).toBe("Not found");
      expect(res.headers.get("set-cookie")).toBeNull();
      expect(res.headers.get("location")).toBeNull();
      expectPrivate(res);
    }
  });

  it("answers not found, without asking the database, for anything that cannot be a key", async () => {
    for (const key of ["short", `${KEY}x`, `${"k".repeat(42)}%`, "..", ""]) {
      const res = await open(key);
      expect(res.status).toBe(404);
      expect(res.headers.get("set-cookie")).toBeNull();
      expectPrivate(res);
    }
    expect(asked).toEqual([]);
  });

  it("answers not found where the deployment has no service key", async () => {
    serviceKey = false;
    const res = await open(KEY);
    expect(res.status).toBe(404);
    expect(res.headers.get("set-cookie")).toBeNull();
    expectPrivate(res);
  });
});
