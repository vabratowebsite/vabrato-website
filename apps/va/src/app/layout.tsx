import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@vabrato/ui/tokens.css";
import "./globals.css";
import { fontVariables } from "./fonts";

export const metadata: Metadata = {
  // Each page names itself (redesign stage 5): "Leads | Vabrato Console". /demo keeps the default.
  title: { template: "%s | Vabrato Console", default: "Vabrato Agent Console" },
  description: "Vabrato staff console: leads, members, transactions and the MLS feed",
  robots: { index: false, follow: false },
};

// The frame pads its fixed bottom bar by the safe-area inset, which needs
// viewport-fit=cover (the console is staff-only, so it is set for every page).
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="min-h-screen bg-soft font-body text-ink antialiased">{children}</body>
    </html>
  );
}
