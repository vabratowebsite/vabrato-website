import type { ReactNode } from "react";
import { PageBanner } from "@/components/live/PageBanner";

/** Shared shell for the placeholder legal pages (review item 4). */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <>
      <PageBanner title={title} />
      <article className="mx-auto max-w-[1140px] px-5 pb-16 pt-4 font-body text-body text-ink">
      <p className="text-body-sm text-muted">Last updated {updated}</p>
      <p role="note" className="mt-6 border border-gold bg-gold-50 p-4 text-body-sm text-ink">
        Placeholder text for review. Vabrato&apos;s final {title.toLowerCase()} replaces this before launch.
      </p>
      <div className="live-prose mt-8 space-y-6 [&_h2]:font-subhead [&_h2]:text-subhead-md [&_h2]:text-navy">{children}</div>
      </article>
    </>
  );
}
