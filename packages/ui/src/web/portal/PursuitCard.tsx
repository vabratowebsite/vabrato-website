import { cx } from "../cx";
import { HouseOutline } from "../icons";
import { IdxIcon } from "../listing/IdxIcon";
import type { LinkLike } from "./nav";
import { Pill } from "./Pill";
import { StatusLadder, type LadderStep } from "./StatusLadder";

export interface PursuitCardProps {
  id: string;
  href: string;
  /** The home's address as the buyer tracks it. */
  title: string;
  /** Already resolved (resolveListingPhoto); decorative, the address sits beside it. */
  photo: { src: string; alt: "" } | null;
  badges: { label: string; tone: "red" | "gold" | "navy" | "green" }[];
  priceLine: string | null;
  /** The ladder step, or null for a lost home (shown as its status word). */
  step: LadderStep | null;
  statusLabel: string;
  /** Listing office of another broker's listing (MLS-2). */
  courtesy: string | null;
  LinkComponent?: LinkLike;
}

/**
 * A home the buyer is pursuing (redesign stage 3): thumbnail, badges, the
 * address as the card's one link (stretched over the card), price line and
 * the five-step bar.
 */
export function PursuitCard({ href, title, photo, badges, priceLine, step, statusLabel, courtesy, LinkComponent = "a" }: PursuitCardProps) {
  return (
    <article className="relative flex border border-line bg-white focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-navy">
      <div className="relative w-28 flex-none bg-navy-50 sm:w-40">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- MLS photos stay unoptimized (review item 8)
          <img src={photo.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-navy/40">
            <HouseOutline size={36} />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2 p-3 md:p-4">
        {badges.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {badges.map((b) => (
              <Pill key={b.label} tone={b.tone}>
                {b.label}
              </Pill>
            ))}
          </div>
        )}
        <h3 className="font-subhead text-subhead-sm text-navy">
          <LinkComponent href={href} className={cx("underline-offset-2 hover:underline focus-visible:outline-none", "after:absolute after:inset-0")}>
            {title}
          </LinkComponent>
        </h3>
        {priceLine && <p className="font-body text-body-sm font-medium text-ink">{priceLine}</p>}
        {step ? <StatusLadder variant="bar" current={step} label={`Progress for ${title}`} /> : <Pill tone="outline">{statusLabel}</Pill>}
        {courtesy && (
          <p className="flex flex-wrap items-center gap-2 font-body text-caption text-muted">
            <IdxIcon />
            Listing courtesy of {courtesy}
          </p>
        )}
      </div>
    </article>
  );
}
