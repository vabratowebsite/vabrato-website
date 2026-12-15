"use client";

import { useActionState, useState } from "react";
import { btnPrimary, btnSecondary, errorCls, inputCls, labelCls, linkAction, mutedCls, okCls } from "@/components/ui";
import { createDemoLinkAction, type DemoLinkState } from "@/lib/demo-actions";

// Demo sign-in (TEMPORARY, 0052): creates the private link, or replaces it,
// and shows the new link once (only its hash is stored, so it can't be shown
// again).
export function DemoLinkForm({ on }: { on: boolean }) {
  const [state, formAction, pending] = useActionState<DemoLinkState, FormData>(createDemoLinkAction, { error: null });
  const [copied, setCopied] = useState<string | null>(null);
  // Gone once demo sign-in is turned off: that link no longer works.
  const link = on ? state.link : undefined;

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="space-y-4">
      <form action={formAction} className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "Working…" : on ? "Make a new link" : "Create demo link"}
        </button>
        {state.error && (
          <p role="alert" className={errorCls}>
            {state.error}
          </p>
        )}
      </form>
      {on && <p className={mutedCls}>A new link replaces the current one: the old link, and every device it unlocked, stops working.</p>}

      {link && (
        <div role="status" className="space-y-3 border border-line bg-soft p-4">
          <label className={labelCls}>
            Your demo link (shown once: copy it now)
            <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className={`${inputCls} mt-1`} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => copy(link)} className={btnSecondary}>
              Copy link
            </button>
            <a href="/demo" className={linkAction}>
              Open the demo page
            </a>
            {copied === link && <p className={okCls}>Copied.</p>}
          </div>
          <p className={mutedCls}>Open it once on each device you demo from. This browser is already unlocked.</p>
        </div>
      )}
    </div>
  );
}
