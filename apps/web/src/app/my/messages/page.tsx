import { Panel, WiringBanner } from "@vabrato/ui/web";
import { ChatLog } from "@/member/components/ChatLog";
import { LiveRefresh } from "@/member/components/LiveRefresh";
import { MemberShell } from "@/member/components/MemberShell";
import { MessageForm } from "@/member/components/MessageForm";
import { newestFirstToChat } from "@/member/live";
import { assignedAgent, requirePortalMember } from "@/member/session";

export const metadata = { title: "Messages" };

// Messages with the member's Vabrato team. Rendered as plain text (React
// escapes it; no links or HTML are interpreted; review item 9). Staff reply
// from the agent console. The wiring banner reminds members that wiring
// instructions never arrive by message (review item 8).
//
// As a chat (redesign stage 5): the newest 200 messages, oldest first, in a
// scrolling log that opens at the newest; the box to write in stays on
// screen above the tab bar; the page re-reads itself every 30 seconds while
// in view and when the member comes back, keeping what they are typing.
const SHOWN = 200;
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function MessagesPage({ searchParams }: Props) {
  const member = await requirePortalMember("/my/messages");
  // "Ask my agent" (Ask Vabrato) fills the box; the member still presses Send.
  const draftParam = (await searchParams).draft;
  const draft = typeof draftParam === "string" ? draftParam.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").slice(0, 4000) : "";
  const { supabase, profile } = member;
  const [{ data: newest }, agent] = await Promise.all([
    supabase.from("messages").select("id, sender_id, body, created_at, read_at").eq("member_id", profile.id).order("created_at", { ascending: false }).limit(200),
    assignedAgent(supabase, profile.agent_id),
  ]);
  const messages = newestFirstToChat(newest ?? []);
  // Only when the team wrote something unread: the page now re-reads itself every 30 seconds.
  if (messages.some((m) => m.sender_id !== profile.id && !m.read_at)) await supabase.rpc("mark_messages_read", { p_member: profile.id });
  const staffName = agent?.display_name ?? "Your Vabrato team";
  const fmt = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <MemberShell member={member} role={member.role} current="messages" eyebrow="Your team" title="Messages">
      <WiringBanner />
      <Panel title={`Conversation with ${staffName}`}>
        <div className="space-y-6">
          {messages.length > 0 ? (
            <div className="space-y-2">
              {messages.length >= SHOWN && <p className="font-body text-caption text-muted">Showing the latest {SHOWN} messages.</p>}
              <ChatLog label="Messages, oldest first" count={messages.length}>
                <ol className="space-y-4">
                  {messages.map((m) => {
                    const mine = m.sender_id === profile.id;
                    return (
                      <li key={m.id} className={`max-w-[80%] border p-4 font-body text-body-sm ${mine ? "ml-auto border-navy bg-white" : "border-line bg-white"}`}>
                        <p className="text-caption text-muted">
                          {mine ? "You" : staffName} · <time dateTime={m.created_at}>{fmt(m.created_at)}</time>
                        </p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-ink">{m.body}</p>
                      </li>
                    );
                  })}
                </ol>
              </ChatLog>
            </div>
          ) : (
            <p className="font-body text-body text-ink">No messages yet. Ask your agent anything about homes, tours or your sale.</p>
          )}
          {/* Stays on screen above the tab bar (on a computer, at the bottom of the window) while the conversation is in view;
              only on screens at least 600 px tall, where it cannot cover too much. */}
          <div className="border-t border-line bg-white pt-4 [@media(min-height:600px)]:sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0">
            <MessageForm defaultValue={draft} />
          </div>
        </div>
      </Panel>
      <LiveRefresh every={30_000} />
    </MemberShell>
  );
}
