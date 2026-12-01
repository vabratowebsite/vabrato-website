"use client";

import { useState, useTransition } from "react";
import { cx, focusLight } from "@vabrato/ui/web";
import { btnSecondary, errorCls, inputCls, okCls } from "@/components/ui";
import { setTaskDueDateAction } from "@/lib/deal-date-actions";

/** "Change date" on one task row: a date field and Save, shown on request. */
export function TaskDate({ taskId, dealId, title, due }: { taskId: string; dealId: string; title: string; due: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(due);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const id = `task-date-${taskId}`;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setValue(due);
          setMsg(null);
          setOpen(true);
        }}
        className={cx("inline-flex min-h-[44px] items-center px-2 font-body text-caption text-navy underline", focusLight)}
      >
        Change date<span className="sr-only">: {title}</span>
      </button>
    );
  }
  return (
    <form
      className="flex w-full flex-wrap items-center gap-2 pb-2 sm:w-auto"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await setTaskDueDateAction(taskId, dealId, value);
          setMsg({ ok: !r.error, text: r.error ?? r.message ?? "Moved." });
          if (!r.error && !r.message?.includes("moved to")) setOpen(false);
        });
      }}
    >
      <label htmlFor={id} className="sr-only">
        New date for {title}
      </label>
      <input id={id} type="date" required value={value} onChange={(e) => setValue(e.target.value)} className={cx(inputCls, "w-auto")} />
      <button type="submit" disabled={pending} className={btnSecondary}>
        {pending ? "Saving…" : "Save"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className={cx("inline-flex min-h-[44px] items-center px-2 font-body text-caption text-muted underline", focusLight)}>
        Cancel
      </button>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={cx("w-full", msg.ok ? okCls : errorCls)}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
