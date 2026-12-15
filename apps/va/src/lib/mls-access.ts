import { STAFF_ROLES, createServiceSupabase, getProfile } from "@vabrato/lib";
import type { supabaseServer } from "@/lib/supabase-server";

/**
 * ACC-1, run after a console sign-in: check whether this staff member is an
 * active MLSListings member of our office (MLS_OFFICE_ID) and record FULL
 * access (0023 verify_agent_access, service role). A failed check never
 * blocks sign-in: the person just stays at IDX level, and Settings shows
 * their access state.
 */
export async function verifyMlsAccess(supabase: Awaited<ReturnType<typeof supabaseServer>>): Promise<void> {
  const office = process.env.MLS_OFFICE_ID;
  if (!office) return;
  try {
    const profile = await getProfile(supabase);
    if (!profile || !STAFF_ROLES.includes(profile.role)) return;
    const { error } = await createServiceSupabase().rpc("verify_agent_access", { p_profile: profile.id, p_email: profile.email, p_office: office });
    if (error) console.error("[mls-access] ACC-1 check failed:", error.code ?? "unknown");
  } catch (e) {
    console.error("[mls-access] ACC-1 check failed:", (e as Error).message.slice(0, 120));
  }
}
