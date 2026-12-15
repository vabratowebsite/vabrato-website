import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Demo sign-in (temporary, 0052): the website address the console sends a
// seller or buyer demo account to. The member's client is a stand-in.

const TOKEN = "ab".repeat(28);

let otpFails = false;
let isDemo: unknown = true;
let otps: unknown[] = [];
let signOuts: unknown[] = [];
let logged: string[] = [];

vi.mock("@/member/supabase-server", () => ({
  memberSupabase: async () => ({
    auth: {
      verifyOtp: async (params: unknown) => {
        otps.push(params);
        return { error: otpFails ? { message: "Token has expired or is invalid" } : null };
      },
      signOut: async (options: unknown) => {
        signOuts.push(options);
        return { error: null };
      },
    },
    rpc: async () => ({ data: isDemo, error: null }),
  }),
}));

const open = async (query: string) => {
  const { GET } = await import("./route");
  return GET(new NextRequest(`https://site.test/auth/demo${query}`));
};

beforeEach(() => {
  otpFails = false;
  isDemo = true;
  otps = [];
  signOuts = [];
  logged = [];
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => void logged.push(args.map(String).join(" ")));
});
afterEach(() => vi.restoreAllMocks());

function expectPrivate(res: Response) {
  expect(res.status).toBe(302);
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(res.headers.get("referrer-policy")).toBe("no-referrer");
  expect(res.headers.get("location")).not.toContain(TOKEN);
}

describe("GET /auth/demo", () => {
  it("signs a demo account in and opens the portal", async () => {
    const res = await open(`?token_hash=${TOKEN}&type=magiclink`);
    expectPrivate(res);
    expect(res.headers.get("location")).toBe("https://site.test/my");
    expect(otps).toEqual([{ token_hash: TOKEN, type: "magiclink" }]);
    expect(signOuts).toEqual([]);
    expect(logged).toEqual([]);
  });

  it("sends anything that is not one of our tokens to the sign-in page, without asking Supabase", async () => {
    for (const query of ["", "?type=magiclink", `?token_hash=pkce_${TOKEN}&type=magiclink`, `?token_hash=${TOKEN}&type=recovery`, `?token_hash=${TOKEN}`, `?code=abc&next=/my`]) {
      const res = await open(query);
      expectPrivate(res);
      expect(res.headers.get("location")).toBe("https://site.test/sign-in?error=link");
    }
    expect(otps).toEqual([]);
  });

  it("sends an expired or used token to the sign-in page", async () => {
    otpFails = true;
    const res = await open(`?token_hash=${TOKEN}&type=magiclink`);
    expectPrivate(res);
    expect(res.headers.get("location")).toBe("https://site.test/sign-in?error=link");
    expect(signOuts).toEqual([]);
  });

  it("signs out an account that is not a demo account, and goes to the sign-in page", async () => {
    isDemo = false;
    const res = await open(`?token_hash=${TOKEN}&type=magiclink`);
    expectPrivate(res);
    expect(res.headers.get("location")).toBe("https://site.test/sign-in?error=link");
    expect(signOuts).toEqual([{ scope: "local" }]);
  });

  it("never follows a next address or writes the token to the log", async () => {
    const res = await open(`?token_hash=${TOKEN}&type=magiclink&next=https://evil.test/`);
    expect(res.headers.get("location")).toBe("https://site.test/my");
    isDemo = false;
    await open(`?token_hash=${TOKEN}&type=magiclink`);
    otpFails = true;
    await open(`?token_hash=${TOKEN}&type=magiclink`);
    expect(logged).toHaveLength(2);
    expect(logged.join("\n")).not.toContain(TOKEN);
  });
});
