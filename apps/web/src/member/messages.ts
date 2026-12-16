import type { SupabaseDb } from "@vabrato/lib";
import { newestFirstToChat } from "./live";

// A member's conversation with their team, as Messages shows it (redesign
// stage 5). One read for the page and for /api/my/messages, so both show
// the same thing. Bodies stay plain text (review item 9).

export interface ChatItem {
  id: number;
  /** Sent by the member (true) or by their team. */
  mine: boolean;
  body: string;
  at: string;
}

/** The newest 200 messages, oldest first. Marks them read only when one from the team is unread. */
export async function loadChat(supabase: SupabaseDb, memberId: string): Promise<ChatItem[]> {
  const { data } = await supabase.from("messages").select("id, sender_id, body, created_at, read_at").eq("member_id", memberId).order("created_at", { ascending: false }).limit(200);
  const rows = newestFirstToChat(data ?? []);
  if (rows.some((m) => m.sender_id !== memberId && !m.read_at)) await supabase.rpc("mark_messages_read", { p_member: memberId });
  return rows.map((m) => ({ id: m.id, mine: m.sender_id === memberId, body: m.body, at: m.created_at }));
}
