"use client";

import { useQuery } from "@tanstack/react-query";
import type { ChatItem } from "../messages";
import { ChatLog } from "./ChatLog";

// The conversation on Messages (redesign stage 5). The page renders it first;
// then new messages are fetched from /api/my/messages every 30 seconds while
// the page is in view, and when the member comes back to it. (Re-rendering
// the whole page instead could sit for up to 60 seconds before showing
// anything.) What the member is typing is in the form below, untouched.

const fmt = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

async function fetchChat(): Promise<ChatItem[]> {
  const res = await fetch("/api/my/messages", { credentials: "same-origin" });
  if (!res.ok) throw Object.assign(new Error("chat"), { status: res.status });
  return ((await res.json()) as { messages: ChatItem[] }).messages;
}

export function ChatThread({ initial, staffName, shown }: { initial: ChatItem[]; staffName: string; shown: number }) {
  const { data: messages = initial } = useQuery({
    queryKey: ["my", "messages"],
    queryFn: fetchChat,
    initialData: initial,
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always",
  });
  if (messages.length === 0) return <p className="font-body text-body text-ink">No messages yet. Ask your agent anything about homes, tours or your sale.</p>;
  return (
    <ChatLog label="Messages, oldest first" count={messages.length}>
      {/* At the top of the history, so it takes no room on the first screen. */}
      {messages.length >= shown && <p className="mb-3 font-body text-caption text-muted">Showing the latest {shown} messages.</p>}
      <ol className="space-y-4">
        {messages.map((m) => (
          <li key={m.id} className={`max-w-[80%] border p-4 font-body text-body-sm ${m.mine ? "ml-auto border-navy bg-white" : "border-line bg-white"}`}>
            <p className="text-caption text-muted">
              {m.mine ? "You" : staffName} · <time dateTime={m.at}>{fmt(m.at)}</time>
            </p>
            <p className="mt-1 whitespace-pre-wrap break-words text-ink">{m.body}</p>
          </li>
        ))}
      </ol>
    </ChatLog>
  );
}
