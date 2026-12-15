import { isDemoOtpType, isDemoTokenHash, type DemoOtpType } from "@vabrato/lib";

// Demo sign-in (TEMPORARY: removed before launch, with migration 0052).
//
// The console (which holds the service key) signs staff demo accounts in
// itself. For the seller and buyer demo accounts it sends the browser here
// with a one-time token from Supabase Auth; the website has no service key
// and needs none. The session is kept only when the database says the
// account is on the demo list and demo sign-in is on (0052 is_demo_login);
// anyone else is signed straight out.

type Refusal = { message: string } | null;

/** The parts of the member's (cookie) client this uses. */
export interface DemoRedeemClient {
  auth: {
    verifyOtp(params: { token_hash: string; type: DemoOtpType }): Promise<{ error: Refusal }>;
    signOut(options: { scope: "local" }): Promise<{ error: Refusal }>;
  };
  rpc(fn: "is_demo_login"): PromiseLike<{ data: unknown; error: Refusal }>;
}

export type DemoRedeemResult = "ok" | "invalid" | "not_demo";

/**
 * "ok": signed in as a demo account. "invalid": not a token the console
 * makes (a member's emailed link is `pkce_…`), or expired or already used;
 * Supabase is not asked about the first kind. "not_demo": the token was good
 * but the account isn't a demo account, so the session it opened is closed
 * again (on this device only).
 */
export async function redeemDemoToken(supabase: DemoRedeemClient, tokenHash: unknown, type: unknown): Promise<DemoRedeemResult> {
  if (!isDemoTokenHash(tokenHash) || !isDemoOtpType(type)) return "invalid";
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) return "invalid";
  const check = await supabase.rpc("is_demo_login");
  if (check.error || check.data !== true) {
    await supabase.auth.signOut({ scope: "local" });
    return "not_demo";
  }
  return "ok";
}
