import { Logo } from "@vabrato/ui/web";

// Shown while a portal page loads (redesign stage 1). It knows nothing about
// the person: the logo, grey placeholders and the outline of the bottom bar,
// so the frame does not jump when the page arrives. Since stage 5 each framed
// section re-exports it from its own loading.tsx, so /my (which only
// redirects) and /my/welcome (no frame) show nothing first.
export function PortalLoading() {
  return (
    <div aria-busy="true" className="min-h-screen bg-soft pb-16 md:pb-0">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex min-h-[56px] w-full max-w-site items-center px-4 md:px-9">
          <Logo src="/brand/vabrato-logo.png" size="sm" />
        </div>
      </div>
      <div className="border-b border-line bg-white">
        <div className="mx-auto w-full max-w-site space-y-2 px-4 py-5 md:px-9">
          <div className="h-3 w-32 bg-line" />
          <div className="h-8 w-64 max-w-full bg-line" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-site space-y-4 px-4 py-6 md:px-9">
        <div className="h-24 border border-line bg-white" />
        <div className="h-40 border border-line bg-white" />
        <div className="h-40 border border-line bg-white" />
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
