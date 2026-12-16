import { apiMember, json, unauthorized } from "@/member/api";
import { isMemberRole } from "@/member/roles";

// What the member tab bar on /search and /listing/* needs (redesign stage
// 1): the person's role and how many messages they have not read. Nothing
// else about them. Private and never cached; the count is read through the
// member's own session, so RLS applies. Staff and people who have not
// finished joining get no role, and so no bar.
export const dynamic = "force-dynamic";

export async function GET() {
  const m = await apiMember();
  if (!m) return unauthorized();
  const role = m.profile.role;
  if (!isMemberRole(role) || !m.profile.onboarded_at) return json({ role: null });
  // The same count the portal frame shows on Messages (member/nav-data.ts).
  const { count } = await m.supabase.from("messages").select("id", { count: "exact", head: true }).eq("member_id", m.profile.id).neq("sender_id", m.profile.id).is("read_at", null);
  return json({ role, unreadMessages: count ?? 0 });
}
