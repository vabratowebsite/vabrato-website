import { describe, expect, it } from "vitest";
import { redeemDemoToken, type DemoRedeemClient } from "./demo";

// Demo sign-in (temporary, 0052): the website's side. The console hands a
// seller or buyer demo account over with a one-time token; this redeems it
// and keeps the session only for an account on the demo list.

const TOKEN = "ab".repeat(28); // the shape of the token hash Supabase's admin API returns

function client(opts: { otpFails?: boolean; isDemo?: unknown; checkFails?: boolean } = {}) {
  const otps: unknown[] = [];
  const rpcs: string[] = [];
  const signOuts: unknown[] = [];
  const supabase: DemoRedeemClient = {
    auth: {
      async verifyOtp(params) {
        otps.push(params);
        return { error: opts.otpFails ? { message: "Token has expired or is invalid" } : null };
      },
      async signOut(options) {
        signOuts.push(options);
        return { error: null };
      },
    },
    rpc(fn) {
      rpcs.push(fn);
      return Promise.resolve(opts.checkFails ? { data: null, error: { message: "boom" } } : { data: "isDemo" in opts ? opts.isDemo : true, error: null });
    },
  };
  return { supabase, otps, rpcs, signOuts };
}

describe("redeemDemoToken", () => {
  it("signs a demo account in", async () => {
    for (const type of ["magiclink", "email"]) {
      const c = client();
      expect(await redeemDemoToken(c.supabase, TOKEN, type)).toBe("ok");
      expect(c.otps).toEqual([{ token_hash: TOKEN, type }]);
      expect(c.rpcs).toEqual(["is_demo_login"]);
      expect(c.signOuts).toEqual([]);
    }
  });

  it("refuses a token that is not ours without calling Supabase", async () => {
    const c = client();
    const tries: [unknown, unknown][] = [
      [`pkce_${TOKEN}`, "magiclink"], // a member's emailed link
      [TOKEN.toUpperCase(), "magiclink"],
      [undefined, "magiclink"],
      [null, "magiclink"],
      ["", "magiclink"],
      [[TOKEN], "magiclink"],
      [TOKEN, "recovery"],
      [TOKEN, "invite"],
      [TOKEN, undefined],
    ];
    for (const [hash, type] of tries) expect(await redeemDemoToken(c.supabase, hash, type)).toBe("invalid");
    expect(c.otps).toEqual([]);
    expect(c.rpcs).toEqual([]);
    expect(c.signOuts).toEqual([]);
  });

  it("reports an expired or used token", async () => {
    const c = client({ otpFails: true });
    expect(await redeemDemoToken(c.supabase, TOKEN, "magiclink")).toBe("invalid");
    expect(c.rpcs).toEqual([]);
    expect(c.signOuts).toEqual([]);
  });

  it("signs out anyone who is not a demo account, on this device only", async () => {
    for (const opts of [{ isDemo: false }, { isDemo: null }, { isDemo: "true" }, { checkFails: true }]) {
      const c = client(opts);
      expect(await redeemDemoToken(c.supabase, TOKEN, "magiclink")).toBe("not_demo");
      expect(c.otps).toHaveLength(1);
      expect(c.signOuts).toEqual([{ scope: "local" }]);
    }
  });
});
