"use client";

import { useActionState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { sendMessageAction, type MessageFormState } from "@/app/my/messages/actions";
import { FormMessage, SubmitButton } from "./controls";

export function MessageForm({ defaultValue = "" }: { defaultValue?: string }) {
  const [state, action, pending] = useActionState<MessageFormState, FormData>(sendMessageAction, { status: "idle" });
  const form = useRef<HTMLFormElement>(null);
  const queries = useQueryClient();
  useEffect(() => {
    if (state.status !== "sent") return;
    // The conversation above shows the new message at once (redesign stage 5).
    void queries.invalidateQueries({ queryKey: ["my", "messages"] });
    form.current?.reset();
    // A box prefilled from the AI Assistant ("Ask my agent") would refill on reset: clear it, and the link.
    const box = form.current?.elements.namedItem("body");
    if (box instanceof HTMLTextAreaElement) box.value = "";
    if (window.location.search.includes("draft=")) window.history.replaceState(null, "", "/my/messages");
  }, [state, queries]);
  return (
    <form ref={form} action={action} className="space-y-3 font-body">
      <label htmlFor="message-body" className="block text-body-sm font-medium text-ink">
        Message your agent
      </label>
      {/* Compact (two lines, Send beside it) so it fits above the tab bar on a phone's first screen (redesign stage 5). */}
      <div className="flex items-end gap-3">
        <textarea id="message-body" name="body" rows={2} maxLength={4000} required defaultValue={defaultValue} className="block min-w-0 flex-1 border border-muted bg-white px-3 py-2 text-body text-ink focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy md:min-h-[96px]" />
        <SubmitButton pending={pending}>Send</SubmitButton>
      </div>
      <FormMessage status={state.status} message={state.message} />
    </form>
  );
}
