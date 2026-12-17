import { Panel, WiringBanner } from "@vabrato/ui/web";
import { ChatThread } from "@/member/components/ChatThread";
import { MemberShell } from "@/member/components/MemberShell";
import { MessageForm } from "@/member/components/MessageForm";
import { loadChat } from "@/member/messages";
import { assignedAgent, requirePortalMember } from "@/member/session";

export const metadata = { title: "Messages" };

// Messages with the member's Vabrato team. Rendered as plain text (React
// escapes it; no links or HTML are interpreted; review item 9). Staff reply
// from the agent console. The wiring banner reminds members that wiring
// instructions never arrive by message (review item 8).
//
// As a chat (redesign stage 5): the newest 200 messages, oldest first, in a
// scrolling log that opens at the newest and is sized so the box to write in
// sits above the tab bar on the first screen. New messages are fetched every
// 30 seconds while the page is in view, and when the member comes back
// (ChatThread); what they are typing stays in the box.
const SHOWN = 200;
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function MessagesPage({ searchParams }: Props) {
  const member = await requirePortalMember("/my/messages");
  // "Ask my agent" (AI Assistant) fills the box; the member still presses Send.
  const draftParam = (await searchParams).draft;
  const draft = typeof draftParam === "string" ? draftParam.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").slice(0, 4000) : "";
  const { supabase, profile } = member;
  const [messages, agent] = await Promise.all([loadChat(supabase, profile.id), assignedAgent(supabase, profile.agent_id)]);
  const staffName = agent?.display_name ?? "Your Vabrato team";

  return (
    <MemberShell member={member} role={member.role} current="messages" eyebrow="Your team" title="Messages">
      <WiringBanner />
      <Panel title={`Conversation with ${staffName}`}>
        <div className="space-y-6">
          <ChatThread initial={messages} staffName={staffName} shown={SHOWN} />
          {/* The conversation above is sized so this box sits just above the tab bar on the first screen. */}
          <MessageForm defaultValue={draft} />
        </div>
      </Panel>
    </MemberShell>
  );
}
