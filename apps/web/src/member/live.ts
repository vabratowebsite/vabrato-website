// Messages as a chat (redesign stage 5): the pure parts, kept out of the
// client components so they can be tested without a browser.

export interface LiveEnv {
  every: number;
  doc: EventTarget & { visibilityState: string };
  win: EventTarget;
  setInterval: typeof setInterval;
  clearInterval: typeof clearInterval;
  now?: () => number;
}

/** Coming back to a tab fires both focus and visibilitychange: one refresh, not two. */
const MIN_GAP = 2_000;

/**
 * Calls `refresh` every `every` ms while the page is in view, and when the
 * member comes back to it (window focus, or the tab becoming visible). Returns
 * a function that stops all of it.
 */
export function startLiveRefresh(refresh: () => void, env: LiveEnv): () => void {
  const now = env.now ?? Date.now;
  let last = Number.NEGATIVE_INFINITY;
  const run = () => {
    if (env.doc.visibilityState !== "visible") return;
    const t = now();
    if (t - last < MIN_GAP) return;
    last = t;
    refresh();
  };
  // Taken out of env first: a browser's setInterval called as env.setInterval(...) throws "Illegal invocation".
  const { setInterval: every, clearInterval: stopEvery } = env;
  const timer = every(run, env.every);
  const onVisible = () => run();
  env.doc.addEventListener("visibilitychange", onVisible);
  env.win.addEventListener("focus", onVisible);
  return () => {
    stopEvery(timer);
    env.doc.removeEventListener("visibilitychange", onVisible);
    env.win.removeEventListener("focus", onVisible);
  };
}

/** True when the conversation is scrolled to (or within `slack` px of) its newest message. */
export function nearBottom(
  el: { scrollTop: number; clientHeight: number; scrollHeight: number },
  slack = 80,
): boolean {
  return el.scrollHeight - (el.scrollTop + el.clientHeight) <= slack;
}

/** The page reads the newest messages first (so it gets the latest 200); the chat shows them oldest first. */
export function newestFirstToChat<T extends { created_at: string }>(rows: T[]): T[] {
  return [...rows].reverse();
}
