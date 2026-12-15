import type { UserRole } from "@vabrato/db";

// Demo sign-in (TEMPORARY: removed before launch, with migration 0052).
//
// A private link unlocks a page on the console that signs a browser in as one
// demo account per role. This file holds the parts both apps share: the
// link's key and its hash, the cookie's name, and the two addresses. It uses
// Web Crypto only (no node: imports), because this package's index is also
// bundled for browsers.

/** The cookie a device holds once the private link has been opened on it. */
export const DEMO_COOKIE = "vabrato_demo";
/** 30 days, in seconds. */
export const DEMO_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

const KEY_RE = /^[A-Za-z0-9_-]{43}$/;
const TOKEN_HASH_RE = /^[0-9a-f]{32,128}$/;
const CONSOLE_ROLES: readonly UserRole[] = ["admin", "agent", "va", "tc"];

/** A new key for the private link: 32 random bytes as base64url (43 characters). */
export function newDemoKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function isDemoKey(v: unknown): v is string {
  return typeof v === "string" && KEY_RE.test(v);
}

/** SHA-256 of the key, in hex. Only this is stored; the key itself never is. */
export async function hashDemoKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const withoutTrailingSlash = (address: string) => address.trim().replace(/\/+$/, "");

/** The private link: opening it once unlocks demo sign-in on that device. */
export function demoUnlockUrl(consoleOrigin: string, key: string): string {
  return `${withoutTrailingSlash(consoleOrigin)}/demo/unlock/${key}`;
}

/** One button on the demo sign-in page. */
export type DemoAccount = { key: string; label: string; role: UserRole };

/** Staff accounts open the console; sellers and buyers open the website's portal. */
export function demoOpensIn(role: UserRole): "console" | "website" {
  return CONSOLE_ROLES.includes(role) ? "console" : "website";
}

/** The token hash Supabase Auth's admin API returns: plain hex, never a member's emailed `pkce_…` token. */
export function isDemoTokenHash(v: unknown): v is string {
  return typeof v === "string" && TOKEN_HASH_RE.test(v);
}

export type DemoOtpType = "magiclink" | "email";

export function isDemoOtpType(v: unknown): v is DemoOtpType {
  return v === "magiclink" || v === "email";
}

/**
 * The website's address, tidied, or null when it is missing or isn't a web
 * address. The console checks this before it asks for a token: a one-time
 * token must never be sent to a host nobody configured.
 */
export function demoSiteBase(siteOrigin: string | null | undefined): string | null {
  let site: URL;
  try {
    site = new URL((siteOrigin ?? "").trim());
  } catch {
    return null;
  }
  if (site.protocol !== "https:" && site.protocol !== "http:") return null;
  return `${site.origin}${withoutTrailingSlash(site.pathname)}`;
}

/** Where the console sends a browser to finish signing in on the website; null when there is no usable address, token or type. */
export function demoRedeemUrl(siteOrigin: string | null | undefined, tokenHash: string, type: string): string | null {
  const base = demoSiteBase(siteOrigin);
  if (!base || !isDemoTokenHash(tokenHash) || !isDemoOtpType(type)) return null;
  return `${base}/auth/demo?token_hash=${tokenHash}&type=${type}`;
}
