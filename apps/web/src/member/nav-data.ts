import { cache } from "react";
import { flagEnabled } from "@/lib/public/listings";
import { memberAiStatus } from "./ai-status";
import { unseenAlertCount } from "./alerts";
import type { NavOpts } from "./nav";
import { buys, sells, type MemberRole } from "./roles";
import { assignedAgent, type AgentCard, type Member } from "./session";

export interface MemberNavData {
  opts: NavOpts;
  unseenAlerts: number;
  agent: AgentCard | null;
  aiTestMode: boolean;
}

/**
 * What the portal frame needs to know about a member: which menu entries
 * are on, the badge counts and their agent. Every read goes through the
 * member's own session, so RLS applies. Cached per request, so the frame and
 * the More page share one set of queries.
 */
export const memberNavData = cache(async (member: Member, role: MemberRole): Promise<MemberNavData> => {
  const [agent, vow, unseen, unread, ai, todoCount, draftCount, flyerCount] = await Promise.all([
    assignedAgent(member.supabase, member.profile.agent_id),
    flagEnabled("vow_enabled"),
    buys(role) ? unseenAlertCount(member.supabase) : Promise.resolve(0),
    member.supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("member_id", member.profile.id)
      .neq("sender_id", member.profile.id)
      .is("read_at", null)
      .then((r) => r.count ?? 0),
    memberAiStatus(member.supabase),
    member.supabase
      .from("member_todos")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", member.profile.id)
      .then((r) => r.count ?? 0),
    member.supabase
      .from("member_drafts")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", member.profile.id)
      .then((r) => r.count ?? 0),
    sells(role)
      ? member.supabase
          .from("member_promos")
          .select("id", { count: "exact", head: true })
          .eq("profile_id", member.profile.id)
          .then((r) => r.count ?? 0)
      : Promise.resolve(0),
  ]);
  return {
    opts: {
      vow,
      unreadMessages: unread,
      assistant: ai.on.length > 0,
      todos: ai.on.includes("ai_member_summarize") || todoCount > 0,
      drafts: ai.on.includes("ai_member_draft") || ai.on.includes("ai_member_cover_letter") || draftCount > 0,
      flyers: ai.on.includes("ai_member_flyer") || flyerCount > 0,
    },
    unseenAlerts: unseen,
    agent,
    aiTestMode: ai.testMode,
  };
});
