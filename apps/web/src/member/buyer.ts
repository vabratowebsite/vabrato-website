import { LADDER_LABEL, STATUS_LABELS, isPropertyStatus } from "@vabrato/lib";
import type { LadderStep } from "@vabrato/ui/web";
import { formatPrice } from "@/lib/format";
import { openHouseShort } from "@/lib/listing-view";
import { resolveListingPhoto } from "@/lib/photos";
import type { SearchRow } from "@/lib/public/listings";
import type { FeedItem } from "./alerts";

// Buyer portal home (redesign stage 3): display values from the buyer's own
// rows (tracked homes, tours, alerts) and the listings' IDX card data. Pure,
// so the page only fetches and arranges.

const PT = "America/Los_Angeles";

/** "Good evening, Jordan", by the time of day in California. */
export function greeting(first: string | undefined, now: Date = new Date()): string {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: PT, hour: "numeric", hourCycle: "h23" }).format(now));
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return first ? `Good ${part}, ${first}` : `Good ${part}`;
}

export interface TrackedHome {
  id: string;
  address: string;
  status: string;
  listing_key: string | null;
}

const ENDED = new Set(["purchased", "lost"]);

/** Homes still being pursued first, then purchased, then lost; newest first within each (the input order). */
export function orderPursuits(homes: TrackedHome[]): TrackedHome[] {
  const rank = (h: TrackedHome) => (h.status === "lost" ? 2 : h.status === "purchased" ? 1 : 0);
  return homes.map((h, i) => ({ h, i })).sort((a, b) => rank(a.h) - rank(b.h) || a.i - b.i).map(({ h }) => h);
}

/** Homes the buyer is still pursuing (not purchased or lost). */
export function pursuingCount(homes: TrackedHome[]): number {
  return homes.filter((h) => !ENDED.has(h.status)).length;
}

/** Tour requests still open: waiting for the agent, or confirmed. */
export function openTourCount(tours: { tour_status: string | null }[]): number {
  return tours.filter((t) => (t.tour_status ?? "requested") === "requested" || t.tour_status === "confirmed").length;
}

/** A buyer with nothing yet sees first steps instead of numbers and lists. */
export function isNewBuyer(n: { saved: number; searches: number; tracked: number; tours: number }): boolean {
  return n.saved === 0 && n.searches === 0 && n.tracked === 0 && n.tours === 0;
}

export interface PursuitView {
  id: string;
  href: string;
  title: string;
  /** Decorative: the address sits beside it. */
  photo: { src: string; alt: "" } | null;
  badges: { label: string; tone: "red" | "gold" | "navy" | "green" }[];
  priceLine: string | null;
  /** The ladder step, or null for a lost home (shown as its status word). */
  step: LadderStep | null;
  statusLabel: string;
  /** Listing office when it is another broker's listing (MLS-2). */
  courtesy: string | null;
}

function priceLine(c: SearchRow): string {
  return [formatPrice(c.list_price), c.bedrooms_total != null ? `${c.bedrooms_total} bd` : null, c.bathrooms_total != null ? `${c.bathrooms_total} ba` : null]
    .filter(Boolean)
    .join(" · ");
}

/**
 * One card per tracked home. Card data only from listing_cards (IDX); photos
 * only through resolveListingPhoto (review item 8); the price badge is the
 * newest price alert for that home in the given feed (newest first).
 */
export function pursuitViews(
  homes: TrackedHome[],
  cards: SearchRow[],
  feed: FeedItem[],
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): PursuitView[] {
  const byKey = new Map(cards.map((c) => [c.listing_key, c]));
  const priceAlert = new Map<string, FeedItem>();
  for (const f of feed) {
    if ((f.kind === "price_drop" || f.kind === "price_change") && !priceAlert.has(f.listingKey)) priceAlert.set(f.listingKey, f);
  }
  return homes.map((h) => {
    const status = isPropertyStatus(h.status) ? h.status : "watching";
    const card = h.listing_key ? (byKey.get(h.listing_key) ?? null) : null;
    const photo = card ? resolveListingPhoto({ url: card.photo_url, storage_path: card.photo_storage_path }, supabaseUrl) : null;
    const price = card ? priceAlert.get(card.listing_key) : undefined;
    const badges: PursuitView["badges"] = [];
    if (price) badges.push({ label: price.label, tone: price.tone });
    if (card?.next_open_house_start) badges.push({ label: `Open ${openHouseShort(card.next_open_house_start, card.next_open_house_end)}`, tone: "navy" });
    return {
      id: h.id,
      href: `/my/pursuing/${h.id}`,
      title: h.address,
      photo: photo ? { src: photo.src, alt: "" } : null,
      badges,
      priceLine: card ? priceLine(card) : null,
      step: LADDER_LABEL[status] ?? null,
      statusLabel: STATUS_LABELS[status],
      courtesy: card && !card.is_own_listing ? (card.list_office_name ?? null) : null,
    };
  });
}
