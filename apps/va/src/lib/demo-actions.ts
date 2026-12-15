"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { DEMO_COOKIE, STAFF_ROLES, demoUnlockUrl, getProfile, hashDemoKey, newDemoKey } from "@vabrato/lib";
import { demoCookieOptions, demoService, demoSignIn } from "@/lib/demo-sign-in";
import type { ActionState } from "@/lib/lead-actions";
import { verifyMlsAccess } from "@/lib/mls-access";
import { supabaseServer } from "@/lib/supabase-server";
import { consoleOrigin } from "@/lib/team-calendar";

// Demo sign-in (TEMPORARY: removed before launch, with migration 0052).
// The page's one-tap sign-in, and the two Settings actions for admins. The
// database checks who may change the link again and writes the audit log.

export interface DemoLinkState extends ActionState {
  /** The private link, returned once: only its hash is stored. */
  link?: string;
}

async function staff() {
  const supabase = await supabaseServer();
  const profile = await getProfile(supabase);
  if (!profile || !STAFF_ROLES.includes(profile.role)) throw new Error("Staff only");
  return { supabase, profile };
}

const ADMIN_ONLY = "Only an admin can do this.";
const friendly = (message: string) => (/admin_only/.test(message) ? ADMIN_ONLY : "That didn't save. Please try again.");

/** A hash turns demo sign-in on with that link; null turns it off. (The generated type doesn't say the argument may be null.) */
const setDemoLogin = (supabase: Awaited<ReturnType<typeof supabaseServer>>, hash: string | null) => supabase.rpc("set_demo_login", { p_key_hash: hash as string });

/**
 * An admin creates the private link, or replaces it: the earlier link and
 * every device it unlocked stop working. The link is returned once and this
 * browser is unlocked with it.
 */
export async function createDemoLinkAction(_prev: DemoLinkState): Promise<DemoLinkState> {
  const { supabase, profile } = await staff();
  if (profile.role !== "admin") return { error: ADMIN_ONLY };
  const key = newDemoKey();
  const { error } = await setDemoLogin(supabase, await hashDemoKey(key));
  if (error) return { error: friendly(error.message) };
  (await cookies()).set(DEMO_COOKIE, key, demoCookieOptions());
  revalidatePath("/settings");
  return { error: null, link: demoUnlockUrl(consoleOrigin(), key) };
}

/** An admin turns demo sign-in off: no link works and the demo page is "not found" everywhere. */
export async function turnOffDemoAction(_prev: ActionState): Promise<ActionState> {
  const { supabase, profile } = await staff();
  if (profile.role !== "admin") return { error: ADMIN_ONLY };
  const { error } = await setDemoLogin(supabase, null);
  if (error) return { error: friendly(error.message) };
  (await cookies()).delete(DEMO_COOKIE);
  revalidatePath("/settings");
  return { error: null, ok: "Demo sign-in is off. Every demo link has stopped working." };
}

/**
 * One tap on the demo page: sign this browser in as the chosen account. A
 * device without the current private link gets "not found", as on the page
 * itself. Staff land in the console; sellers and buyers are sent to the
 * website, which finishes the sign-in there.
 */
export async function demoSignInAction(form: FormData): Promise<void> {
  const cookie = (await cookies()).get(DEMO_COOKIE)?.value;
  // One cookie client for the sign-in and the check that follows it.
  let session: Awaited<ReturnType<typeof supabaseServer>> | undefined;
  const result = await demoSignIn(
    { service: demoService(), session: async () => (session ??= await supabaseServer()), siteUrl: process.env.PUBLIC_SITE_URL },
    cookie,
    form.get("account"),
  );
  if (result.kind === "locked") notFound();
  if (result.kind === "failed") redirect("/demo?error=1");
  if (result.kind === "website") redirect(result.url);
  if (session) await verifyMlsAccess(session);
  redirect("/");
}
