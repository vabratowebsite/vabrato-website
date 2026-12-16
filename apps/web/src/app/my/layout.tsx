import type { Viewport } from "next";
import type { ReactNode } from "react";

// Member portal. Personal data: never indexed, never cached (each page reads
// the member's session; middleware refreshes it on /my paths).
export const dynamic = "force-dynamic";
// Each page names itself (redesign stage 5): "Saved homes | My portal | Vabrato".
export const metadata = { title: { template: "%s | My portal | Vabrato", default: "My portal | Vabrato" }, robots: { index: false, follow: false } };

// The frame pads its fixed bottom bar by the safe-area inset, which needs
// viewport-fit=cover. Set here, not in the root layout, so public pages keep
// the default viewport.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function MyLayout({ children }: { children: ReactNode }) {
  return children;
}
