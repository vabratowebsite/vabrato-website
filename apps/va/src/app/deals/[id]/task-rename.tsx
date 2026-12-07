"use client";

import { useState, useTransition } from "react";
import { cx, focusLight } from "@vabrato/ui/web";
import { btnSecondary, errorCls, inputCls, mutedCls, okCls } from "@/components/ui";
import { renameTaskAction } from "@/lib/deal-date-actions";

/**
 * "Rename" on one task row (0051): the task's own name, shown here, on the
 * deal's Google calendar and in the seller's to-dos. The checklist name stays
 * underneath; an empty name goes back to it.
 */
export function TaskRename({ taskId, dealId, name, checklist }: { taskId: string; dealId: string; name: string; checklist: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(name);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const id = `task-name-${taskId}`;
  const hint = `${id}-hint`;

  if (!open) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setValue(name);
            setMsg(null);
            setOpen(true);
          }}
          className={cx("inline-flex min-h-[44px] items-center px-2 font-body text-caption text-navy underline", focusLight)}
        >
          Rename<span className="sr-only">: {name}</span>
        </button>
        {msg?.ok && (
          <p role="status" className={cx("sr-only")}>
            {msg.text}
          </p>
        )}
      </>
    );
  }
  return (
    <form
      className="flex w-full flex-wrap items-center gap-2 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await renameTaskAction(taskId, dealId, value);
          setMsg({ ok: !r.error, text: r.error ?? r.message ?? "Renamed." });
          if (!r.error) setOpen(false);
        });
      }}
    >
      <label htmlFor={id} className="sr-only">
        New name for {name}
      </label>
      <input id={id} value={value} maxLength={200} aria-describedby={hint} onChange={(e) => setValue(e.target.value)} className={cx(inputCls, "min-w-0 flex-1")} />
      <button type="submit" disabled={pending} className={btnSecondary}>
        {pending ? "Saving…" : "Save"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className={cx("inline-flex min-h-[44px] items-center px-2 font-body text-caption text-muted underline", focusLight)}>
        Cancel
      </button>
      <p id={hint} className={cx("w-full", mutedCls)}>
        Checklist name: {checklist}. Leave it empty to go back to that.
      </p>
      {msg && !msg.ok && (
        <p role="alert" className={cx("w-full", errorCls)}>
          {msg.text}
        </p>
      )}
      {msg?.ok && <p className={cx("w-full", okCls)}>{msg.text}</p>}
    </form>
  );
}
