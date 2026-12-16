import { apiMember, json, unauthorized } from "@/member/api";
import { loadChat } from "@/member/messages";
import { isMemberRole } from "@/member/roles";

// The member's conversation for Messages (redesign stage 5): the page asks
// for it every 30 seconds while in view, and when the member comes back.
// Private and never cached; read through the member's own session, so RLS
// applies. Members who have finished joining only, as the page.
export const dynamic = "force-dynamic";

export async function GET() {
  const m = await apiMember();
  if (!m) return unauthorized();
  if (!isMemberRole(m.profile.role) || !m.profile.onboarded_at) return json({ error: "not_a_member" }, 403);
  return json({ messages: await loadChat(m.supabase, m.profile.id) });
}
