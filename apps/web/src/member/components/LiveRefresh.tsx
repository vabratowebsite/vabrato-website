"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { startLiveRefresh } from "../live";

// Re-reads the page from the server every `every` ms while it is in view, and
// when the member comes back to it (redesign stage 5, Messages). A refresh
// keeps client state, so a message being typed stays in its box.
export function LiveRefresh({ every }: { every: number }) {
  const router = useRouter();
  useEffect(
    () =>
      startLiveRefresh(() => router.refresh(), {
        every,
        doc: document,
        win: window,
        setInterval,
        clearInterval,
      }),
    [router, every],
  );
  return null;
}
