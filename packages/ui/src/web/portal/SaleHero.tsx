import { cx } from "../cx";
import { BrandFan } from "../site/BrandFan";
import { Pill, type PillTone } from "./Pill";

export interface SaleHeroProps {
  /** "Seller portal · 88 Hillcrest Dr, San Carlos (sample)" */
  eyebrow: string;
  /** The big number ("14"), or null when the words stand alone ("Closed"). */
  count: string | null;
  /** "days to closing", "Closing today", "Closed" */
  text: string;
  /** "Closing Wednesday, December 30" */
  dateLine: string | null;
  status: { label: string; tone: PillTone };
  progress: { done: number; total: number } | null;
  /** The home's photo, already resolved (MLS photos: resolveListingPhoto). */
  photo: { src: string; alt: string } | null;
  /** h2 in the style guide, where the page already has an h1. */
  headingLevel?: "h1" | "h2";
}

/**
 * Seller home header (redesign stage 2): the countdown set large on a navy
 * band, the closing date, steps done, the sale's status, and the home's photo
 * (or the fan panel). It replaces the plain page title (AppShell `header`),
 * so it carries the page's heading.
 */
export function SaleHero({ eyebrow, count, text, dateLine, status, progress, photo, headingLevel: H = "h1" }: SaleHeroProps) {
  // A navy or outline pill would vanish on the navy band.
  const tone: PillTone = status.tone === "navy" || status.tone === "outline" ? "neutral" : status.tone;
  return (
    <div className="bg-navy text-white">
      <div className="mx-auto flex w-full max-w-site flex-col-reverse md:flex-row md:items-stretch md:gap-10 md:px-9">
        <div className="relative min-w-0 flex-1 overflow-hidden px-4 py-6 md:px-0 md:py-10">
          <BrandFan className="pointer-events-none absolute -bottom-2 -right-24 w-80 opacity-15 md:right-0" />
          <div className="relative space-y-3 md:space-y-4">
            <Pill tone={tone} dot>
              {status.label}
            </Pill>
            <p className="font-body text-label font-medium uppercase tracking-wide text-gold">{eyebrow}</p>
            <H className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-normal">
              {count && <span className="font-display text-[64px] leading-none md:text-[96px]">{count}</span>}
              {count && " "}
              <span className="font-display text-display-sm uppercase md:text-display-md">{text}</span>
            </H>
            {dateLine && <p className="font-body text-body text-white">{dateLine}</p>}
            {progress && (
              <div className="space-y-2 pt-1">
                <div aria-hidden="true" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${progress.total}, minmax(0, 1fr))` }}>
                  {Array.from({ length: progress.total }, (_, i) => (
                    <span key={i} className={cx("h-1.5", i < progress.done ? "bg-gold" : "bg-white/25")} />
                  ))}
                </div>
                <p className="font-body text-body-sm text-white">{`${progress.done} of ${progress.total} steps done`}</p>
              </div>
            )}
          </div>
        </div>
        {photo ? (
          <div className="relative h-44 flex-none sm:h-56 md:my-8 md:h-auto md:min-h-[280px] md:w-[46%]">
            {/* eslint-disable-next-line @next/next/no-img-element -- MLS photos stay unoptimized (review item 8) */}
            <img src={photo.src} alt={photo.alt} className="absolute inset-0 h-full w-full object-cover" />
          </div>
        ) : (
          // Below md the fan already sits faintly in the band; the panel would only push the page down.
          <div className="hidden flex-none items-center justify-center bg-navy-deep md:my-8 md:flex md:min-h-[280px] md:w-[46%]">
            <BrandFan className="w-2/3 opacity-70" />
          </div>
        )}
      </div>
    </div>
  );
}
