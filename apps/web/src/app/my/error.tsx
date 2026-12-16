"use client";

import { Button } from "@vabrato/ui/web";

// Shown when a portal page fails to render (redesign stage 1). It never
// shows the failure itself: details stay in the server log, not on screen.
export default function PortalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="mx-auto max-w-xl space-y-6 px-4 py-20 text-center md:px-6">
      <h1 className="font-display text-display-sm uppercase text-navy">Something went wrong on this page</h1>
      <p className="font-body text-body-lg text-ink">Try again, or go back to your portal.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="navy" size="sm" underline={false} onClick={() => reset()}>
          Try again
        </Button>
        <Button href="/my" size="sm">
          Back to my portal
        </Button>
      </div>
    </main>
  );
}
