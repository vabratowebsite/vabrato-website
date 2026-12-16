import { IdxIcon, Pill } from "@vabrato/ui/web";
import { timeAgo, type FeedItem } from "../alerts";

// "What changed" list (mockup 05). Other brokers' listings show the listing
// broker (MLS-2); the page adds <MlsAttribution> (MLS-1).
export function AlertFeed({ items, emptyText }: { items: FeedItem[]; emptyText: string }) {
  if (items.length === 0) return <p className="font-body text-body text-ink">{emptyText}</p>;
  return (
    <ul className="divide-y divide-line font-body text-body-sm text-ink">
      {items.map((i) => (
        <li key={i.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-2">
              <Pill tone={i.tone} dot>
                {i.label}
              </Pill>
              {!i.seen && <span className="text-caption font-medium uppercase tracking-label text-gold-ink">New</span>}
            </p>
            <p className="text-body text-ink">
              {i.href ? (
                <a href={i.href} className="inline-flex min-h-[24px] items-center font-medium text-navy underline">
                  {i.title}
                </a>
              ) : (
                i.title
              )}
              {i.price && <> · now {i.price}</>}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 text-caption text-muted">
              <span>
                {i.search ? `Matches “${i.search}” · ` : ""}
                {timeAgo(i.at)} · from MLS
              </span>
              {/* Another broker's listing: the IDX mark beside the listing broker (MLS-2, redesign stage 5). */}
              {i.broker && (
                <span className="inline-flex items-center gap-1.5">
                  <IdxIcon />
                  Listing courtesy of {i.broker}
                </span>
              )}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
