import { Panel, cx, focusLight } from "@vabrato/ui/web";
import type { ListingPhoto } from "../seller";

const MAX = 4;

/**
 * Up to four more photos of the seller's own listing (seller home, redesign
 * stage 2), already resolved through resolveListingPhoto, and a link to the
 * public listing page. MLS photos stay unoptimized (review item 8); the page
 * shows MlsAttribution whenever this renders.
 */
export function ListingPhotoStrip({ photos, href }: { photos: ListingPhoto[]; href: string | null }) {
  if (photos.length === 0) return null;
  return (
    <Panel
      title="Your listing photos"
      action={
        href ? (
          // A plain link: the listing page is outside the portal.
          <a href={href} className={cx("inline-flex min-h-[44px] items-center font-body text-label font-medium uppercase tracking-label text-navy hover:underline", focusLight)}>
            View the listing
          </a>
        ) : undefined
      }
    >
      <ul className="grid list-none grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {photos.slice(0, MAX).map((p) => (
          <li key={p.src}>
            {/* eslint-disable-next-line @next/next/no-img-element -- MLS photos stay unoptimized (review item 8) */}
            <img src={p.src} alt={p.alt} loading="lazy" decoding="async" className="aspect-[4/3] w-full bg-soft object-cover" />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
