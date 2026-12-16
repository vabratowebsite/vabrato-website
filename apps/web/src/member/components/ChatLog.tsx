"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { cx, focusLightInset } from "@vabrato/ui/web";
import { nearBottom } from "../live";

// The conversation as a chat (redesign stage 5): its own scrolling area that
// opens at the newest message, so the page above it (and the wiring banner)
// stays where it is. A new message scrolls into view only if the member was
// already at the newest one; someone reading older messages is left there.
// role="log" lets screen readers announce messages that arrive.
export function ChatLog({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const seen = useRef(-1);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (seen.current === -1 || (count > seen.current && following.current))
      el.scrollTop = el.scrollHeight;
    seen.current = count;
  }, [count]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onScroll = () => {
      following.current = nearBottom(el);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      ref={box}
      role="log"
      tabIndex={0}
      aria-label={label}
      className={cx(
        "max-h-[min(60vh,560px)] overflow-y-auto overscroll-contain pr-1",
        focusLightInset,
      )}
    >
      {children}
    </div>
  );
}
