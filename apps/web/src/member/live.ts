// Messages as a chat (redesign stage 5): the pure parts, kept out of the
// client components so they can be tested without a browser. (New messages
// are fetched by ChatThread through TanStack Query, which pauses while the
// page is hidden and fetches again when the member comes back.)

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

/**
 * The conversation's height on the first screen: whatever is left between
 * where it starts and what has to fit below it (the box to write in, the
 * panel's padding, the tab bar), so the box sits above the tab bar without
 * covering anything. At least `min` (a short screen scrolls the page
 * instead), at most `max`.
 */
export function fitLogHeight({
  viewport,
  logTop,
  below,
  min = 200,
  max = 560,
}: {
  viewport: number;
  logTop: number;
  below: number;
  min?: number;
  max?: number;
}): number {
  return Math.round(Math.min(max, Math.max(min, viewport - logTop - below)));
}
