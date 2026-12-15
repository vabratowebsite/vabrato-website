import { describe, expect, it } from "vitest";
import type { UserRole } from "@vabrato/db";
import { STAFF_ROLES } from "./auth/server";
import {
  DEMO_COOKIE,
  DEMO_COOKIE_MAX_AGE,
  demoOpensIn,
  demoRedeemUrl,
  demoSiteBase,
  demoUnlockUrl,
  hashDemoKey,
  isDemoKey,
  isDemoOtpType,
  isDemoTokenHash,
  newDemoKey,
} from "./demo-sign-in";

// Demo sign-in (temporary, 0052): the link's key, its hash, and the two addresses.

const ROLES: UserRole[] = ["admin", "agent", "va", "tc", "seller", "buyer", "both"];
const TOKEN = "ab12".repeat(14); // the shape Supabase Auth returns: 56 hex characters

describe("the cookie", () => {
  it("is named vabrato_demo and lasts 30 days", () => {
    expect(DEMO_COOKIE).toBe("vabrato_demo");
    expect(DEMO_COOKIE_MAX_AGE).toBe(30 * 24 * 60 * 60);
  });
});

describe("the link's key", () => {
  it("is 43 URL-safe characters, different every time", () => {
    const a = newDemoKey();
    const b = newDemoKey();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(isDemoKey(a)).toBe(true);
    expect(isDemoKey(b)).toBe(true);
  });

  it("rejects anything that is not a key", () => {
    const k = "A".repeat(43);
    expect(isDemoKey(k)).toBe(true);
    expect(isDemoKey(k.slice(1))).toBe(false); // 42
    expect(isDemoKey(`${k}A`)).toBe(false); // 44
    expect(isDemoKey(`${k.slice(1)}+`)).toBe(false);
    expect(isDemoKey(`${k.slice(1)}/`)).toBe(false);
    expect(isDemoKey(`${k.slice(1)}=`)).toBe(false);
    expect(isDemoKey(`${k.slice(1)}\n`)).toBe(false);
    for (const v of [undefined, null, 43, {}, [k], ""]) expect(isDemoKey(v)).toBe(false);
  });

  it("hashes with SHA-256, in hex", async () => {
    expect(await hashDemoKey("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    const k = newDemoKey();
    expect(await hashDemoKey(k)).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashDemoKey(k)).toBe(await hashDemoKey(k));
    expect(await hashDemoKey(k)).not.toBe(await hashDemoKey(newDemoKey()));
  });
});

describe("the private link", () => {
  const K = "k".repeat(43);
  it("is <console>/demo/unlock/<key>, whatever slashes the console address ends with", () => {
    expect(demoUnlockUrl("https://console.vabrato.com", K)).toBe(`https://console.vabrato.com/demo/unlock/${K}`);
    expect(demoUnlockUrl("https://console.vabrato.com/", K)).toBe(`https://console.vabrato.com/demo/unlock/${K}`);
    expect(demoUnlockUrl("https://console.vabrato.com//", K)).toBe(`https://console.vabrato.com/demo/unlock/${K}`);
  });
});

describe("where each account opens", () => {
  it("staff open the console; sellers and buyers open the website", () => {
    for (const r of ["admin", "agent", "va", "tc"] as const) expect(demoOpensIn(r)).toBe("console");
    for (const r of ["seller", "buyer", "both"] as const) expect(demoOpensIn(r)).toBe("website");
  });

  it("agrees with the console's own list of staff roles", () => {
    for (const r of ROLES) expect(demoOpensIn(r) === "console").toBe(STAFF_ROLES.includes(r));
  });
});

describe("the one-time token", () => {
  it("accepts only a plain lower-case hex hash", () => {
    expect(isDemoTokenHash(TOKEN)).toBe(true);
    expect(isDemoTokenHash("a".repeat(32))).toBe(true);
    expect(isDemoTokenHash("a".repeat(128))).toBe(true);
    expect(isDemoTokenHash("a".repeat(31))).toBe(false);
    expect(isDemoTokenHash("a".repeat(129))).toBe(false);
    expect(isDemoTokenHash(`pkce_${TOKEN}`)).toBe(false); // a member's emailed link
    expect(isDemoTokenHash(TOKEN.toUpperCase())).toBe(false);
    expect(isDemoTokenHash(`${TOKEN}&next=/x`)).toBe(false);
    for (const v of [undefined, null, 1, {}, [TOKEN], ""]) expect(isDemoTokenHash(v)).toBe(false);
  });

  it("accepts only the two token types Supabase uses for a sign-in link", () => {
    expect(isDemoOtpType("magiclink")).toBe(true);
    expect(isDemoOtpType("email")).toBe(true);
    for (const v of ["recovery", "invite", "signup", "email_change", "", undefined, null, 1]) expect(isDemoOtpType(v)).toBe(false);
  });
});

describe("the hand-off to the website", () => {
  const want = `https://x.test/auth/demo?token_hash=${TOKEN}&type=magiclink`;

  it("is <website>/auth/demo with the token and its type", () => {
    expect(demoRedeemUrl("https://x.test", TOKEN, "magiclink")).toBe(want);
  });

  it("is the same address when the website address ends with a slash", () => {
    expect(demoRedeemUrl("https://x.test/", TOKEN, "magiclink")).toBe(want);
    expect(demoRedeemUrl(" https://x.test// ", TOKEN, "magiclink")).toBe(want);
  });

  it("gives no address, rather than a broken one, when the website address is missing or not a web address", () => {
    for (const origin of [undefined, null, "", "   ", "x.test", "/relative", "javascript:alert(1)", "ftp://x.test"]) {
      expect(demoRedeemUrl(origin, TOKEN, "magiclink")).toBeNull();
    }
  });

  it("knows a usable website address before any token exists", () => {
    expect(demoSiteBase("https://x.test/")).toBe("https://x.test");
    expect(demoSiteBase("http://localhost:3003")).toBe("http://localhost:3003");
    expect(demoSiteBase("https://x.test/base/?a=b#c")).toBe("https://x.test/base");
    for (const origin of [undefined, null, "", "   ", "x.test", "/relative", "javascript:alert(1)", "ftp://x.test"]) expect(demoSiteBase(origin)).toBeNull();
  });

  it("gives no address for a token or type that is not ours", () => {
    expect(demoRedeemUrl("https://x.test", `pkce_${TOKEN}`, "magiclink")).toBeNull();
    expect(demoRedeemUrl("https://x.test", TOKEN, "recovery")).toBeNull();
  });
});
