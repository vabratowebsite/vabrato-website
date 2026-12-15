import { z } from "zod";
import type { UserRole } from "@vabrato/db";
import {
  DEMO_COOKIE_MAX_AGE,
  createServiceSupabase,
  demoOpensIn,
  demoRedeemUrl,
  demoSiteBase,
  hashDemoKey,
  isDemoKey,
  isDemoOtpType,
  isDemoTokenHash,
  type DemoAccount,
  type DemoOtpType,
} from "@vabrato/lib";

// Demo sign-in (TEMPORARY: removed before launch, with migration 0052).
//
// A device that opened the private link holds its key in a cookie. With it,
// the console lists the demo accounts and, on a tap, asks Supabase Auth for a
// one-time token for that one account: staff tokens are redeemed here, member
// tokens on the website (/auth/demo). The service key never leaves the
// console, and every check of the link runs in the 0052 functions.
//
// Anything that isn't right is "locked" (the page answers "not found") or
// "failed" (back to the page with a plain message). Nothing here logs a key,
// hash, token or email.

type Refusal = { message: string } | null;

/** The parts of the service client this uses. */
export interface DemoService {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: Refusal }>;
  auth: {
    admin: {
      generateLink(params: { type: "magiclink"; email: string }): Promise<{
        data: { properties: { hashed_token: string; verification_type: string } | null };
        error: Refusal;
      }>;
    };
  };
}

/** The browser's own (cookie) client: only what redeems a staff token. */
export interface DemoSession {
  auth: { verifyOtp(params: { token_hash: string; type: DemoOtpType }): Promise<{ error: Refusal }> };
}

/** The service client, or null where this deployment has no service key (previews): demo sign-in is simply locked there. */
export function demoService(): DemoService | null {
  try {
    return createServiceSupabase();
  } catch {
    return null;
  }
}

/** How the unlock cookie is set: 30 days, not readable by scripts, sent over HTTPS only in production. */
export const demoCookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: DEMO_COOKIE_MAX_AGE });

const ROLES = ["admin", "agent", "va", "tc", "seller", "buyer", "both"] as const satisfies readonly UserRole[];
const Accounts = z.array(z.object({ key: z.string(), label: z.string(), role: z.enum(ROLES) }));
const Target = z.tuple([z.object({ email: z.string().min(3), role: z.enum(ROLES) })]);
const ACCOUNT_KEY = /^[a-z][a-z0-9_]{0,31}$/;

/** The hash of this device's cookie while it is the current link's; null when locked. */
async function openHash(service: DemoService | null, cookie: string | undefined): Promise<string | null> {
  if (!service || !isDemoKey(cookie)) return null;
  const hash = await hashDemoKey(cookie);
  const { data, error } = await service.rpc("demo_login_open", { p_key_hash: hash });
  return !error && data === true ? hash : null;
}

/** True while demo sign-in is on and this device holds the current link. */
export async function demoOpen(service: DemoService | null, cookie: string | undefined): Promise<boolean> {
  return (await openHash(service, cookie)) !== null;
}

/** The buttons for an unlocked device; null when locked. */
export async function demoAccounts(service: DemoService | null, cookie: string | undefined): Promise<DemoAccount[] | null> {
  const hash = await openHash(service, cookie);
  if (!service || !hash) return null;
  const { data, error } = await service.rpc("demo_login_accounts", { p_key_hash: hash });
  const parsed = error ? null : Accounts.safeParse(data);
  return parsed?.success ? parsed.data : [];
}

export type DemoSignInResult = { kind: "locked" } | { kind: "failed" } | { kind: "console" } | { kind: "website"; url: string };

function failed(step: "account" | "website address" | "token" | "session"): DemoSignInResult {
  console.error(`[demo] sign-in failed at: ${step}`);
  return { kind: "failed" };
}

/**
 * Signs this browser in as one listed account. Staff: the token is redeemed
 * on `session` (the console's cookie client) and the result is "console".
 * Members: no console session is set; the result carries the website address
 * that redeems the token there.
 */
export async function demoSignIn(
  deps: { service: DemoService | null; session: () => Promise<DemoSession>; siteUrl: string | undefined },
  cookie: string | undefined,
  key: unknown,
): Promise<DemoSignInResult> {
  const { service } = deps;
  const hash = await openHash(service, cookie);
  if (!service || !hash) return { kind: "locked" };
  if (typeof key !== "string" || !ACCOUNT_KEY.test(key)) return { kind: "failed" };

  const found = await service.rpc("demo_login_target", { p_key_hash: hash, p_key: key });
  const target = found.error ? null : Target.safeParse(found.data);
  if (!target?.success) return failed("account");
  const { email, role } = target.data[0];
  const opensIn = demoOpensIn(role);
  // Checked before a token exists: one is never made that has nowhere to go.
  if (opensIn === "website" && !demoSiteBase(deps.siteUrl)) return failed("website address");

  const link = await service.auth.admin.generateLink({ type: "magiclink", email });
  const made = link.error ? null : link.data.properties;
  if (!made || !isDemoTokenHash(made.hashed_token) || !isDemoOtpType(made.verification_type)) return failed("token");

  if (opensIn === "website") {
    const url = demoRedeemUrl(deps.siteUrl, made.hashed_token, made.verification_type);
    return url ? { kind: "website", url } : failed("website address");
  }
  const session = await deps.session();
  const { error } = await session.auth.verifyOtp({ token_hash: made.hashed_token, type: made.verification_type });
  return error ? failed("session") : { kind: "console" };
}
