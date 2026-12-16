"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { cx, focusLightInset } from "@vabrato/ui/web";
import { fitLogHeight, nearBottom } from "../live";

// The conversation as a chat (redesign stage 5): its own scrolling area that
// opens at the newest message, so the page above it (and the wiring banner)
// stays where it is. It is sized to the screen, so the box to write in below
// it sits just above the tab bar on the first screen. A new message scrolls
// into view only if the member was already at the newest one; someone
// reading older messages is left there. role="log" lets screen readers
// announce messages that arrive.
export function ChatLog({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const seen = useRef(-1);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (seen.current === -1 || (count > seen.current && following.current)) el.scrollTop = el.scrollHeight;
    seen.current = count;
  }, [count]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const panel = el.closest("section")?.getBoundingClientRect();
      const bar = document.querySelector<HTMLElement>(".app-tab-bar");
      const barHeight = bar && bar.offsetHeight > 0 ? bar.offsetHeight : 0;
      // Measured from the top of the page, as the member first sees it.
      const below = (panel ? panel.bottom - r.bottom : 0) + barHeight + 8;
      el.style.maxHeight = `${fitLogHeight({ viewport: window.innerHeight, logTop: r.top + window.scrollY, below })}px`;
      if (following.current) el.scrollTop = el.scrollHeight;
    };
    fit();
    window.addEventListener("resize", fit);
    // Fonts and long messages settle after the first paint: stay at the newest while following.
    const content = el.firstElementChild; // the wrapper below
    const settle = new ResizeObserver(() => {
      if (following.current) el.scrollTop = el.scrollHeight;
    });
    if (content) settle.observe(content);
    return () => {
      window.removeEventListener("resize", fit);
      settle.disconnect();
    };
  }, []);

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
    <div ref={box} role="log" tabIndex={0} aria-label={label} className={cx("max-h-[min(60vh,560px)] overflow-y-auto overscroll-contain pb-1 pr-1", focusLightInset)}>
      <div>{children}</div>
    </div>
  );
}
