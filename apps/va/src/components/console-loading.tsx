"use client";

import { usePathname } from "next/navigation";
import { Logo } from "@vabrato/ui/web";
import { isBarePath } from "@/lib/bare-paths";

// Shown while a console page loads (redesign stage 1). It knows nothing
// about the person or their work: the logo and grey placeholders in the
// outline of the frame, so the screen does not jump when the page arrives.
// The print layouts have no frame, so they get a plain placeholder.
//
// Each section folder under app/ re-exports this as its loading.tsx. There
// is deliberately no app/loading.tsx: a loading screen makes a page answer
// 200 before it has decided anything, and the demo sign-in page must answer
// "not found" exactly like an address that does not exist while its link is
// off (see app/demo/page.tsx).
export function ConsoleLoading() {
  const bare = isBarePath(usePathname() ?? "/");
  if (bare) {
    return (
      <div aria-busy="true" className="flex min-h-screen items-center justify-center bg-soft">
        <p role="status" className="sr-only">
          Loading
        </p>
        <div className="h-40 w-full max-w-md border border-line bg-white" />
      </div>
    );
  }
  return (
    <div aria-busy="true" className="min-h-screen bg-soft pb-16 md:flex md:pb-0">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="hidden bg-navy md:block md:w-60 md:flex-none">
        <div className="m-4 flex justify-center bg-white px-4 py-2">
          <Logo src="/brand/vabrato-logo.png" size="sm" />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-h-[56px] items-center border-b border-line bg-white px-4 md:px-9">
          <span className="md:hidden">
            <Logo src="/brand/vabrato-logo.png" size="sm" />
          </span>
        </div>
        <div className="space-y-2 border-b border-line bg-white px-4 py-5 md:px-9">
          <div className="h-3 w-32 bg-line" />
          <div className="h-8 w-64 max-w-full bg-line" />
        </div>
        <div className="space-y-4 px-4 py-6 md:px-9">
          <div className="h-24 border border-line bg-white" />
          <div className="h-40 border border-line bg-white" />
          <div className="h-40 border border-line bg-white" />
        </div>
      </div>
      <div aria-hidden="true" className="fixed inset-x-0 bottom-0 grid h-16 grid-cols-5 border-t border-line bg-white md:hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center justify-center">
            <div className="h-6 w-6 rounded-full bg-line" />
          </div>
        ))}
      </div>
    </div>
  );
}
