import type { ListingPerformance, ListingPerformanceWeek } from "@vabrato/db";
import { buildTimeline, diffDays, fmtShort, type SellerTimeline, type SupabaseDb } from "@vabrato/lib";
import type { TimelineItem } from "@vabrato/ui/web";
import { addressParts } from "@/app/(site)/listing/[key]/listing-data";
import { listingPath } from "@/lib/format";
import { resolveListingPhoto } from "@/lib/photos";
import type { Listing } from "@/lib/public/listings";

// Seller portal data (mockup 06). RLS: a seller reads only deals they're a
// member of, and only that deal's contingencies and tasks. Listing activity
// comes from listing_performance() (counts only; 0021).

export interface SellerDeal {
  id: string;
  address: string;
  ratification_date: string;
  days_to_close: number;
  rent_back_days: number;
  sale_price: number | null;
  status: "active" | "closed" | "cancelled";
  listing_key: string | null;
  /** Made-up data for trying features (0044). */
  is_test: boolean;
}

export interface SellerTodo {
  title: string;
  due_date: string;
  done: boolean;
}

/** Active deals first, newest first. */
export async function sellerDeals(supabase: SupabaseDb): Promise<SellerDeal[]> {
  const { data } = await supabase
    .from("deals")
    .select("id, address, ratification_date, days_to_close, rent_back_days, sale_price, status, listing_key, is_test")
    .order("created_at", { ascending: false })
    .limit(20);
  const deals = (data ?? []) as SellerDeal[];
  return [...deals.filter((d) => d.status === "active"), ...deals.filter((d) => d.status !== "active")];
}

/** The deal a page shows: ?deal= when it's one of theirs, else the first. */
export function pickDeal(deals: SellerDeal[], requested: string | undefined): SellerDeal | null {
  return deals.find((d) => d.id === requested) ?? deals[0] ?? null;
}

export async function dealTimeline(supabase: SupabaseDb, deal: SellerDeal, today: string): Promise<{ timeline: SellerTimeline; todos: SellerTodo[] }> {
  const [{ data: contingencies }, { data: tasks }] = await Promise.all([
    supabase.from("deal_contingencies").select("kind, due_date, removed_at").eq("deal_id", deal.id),
    supabase.from("tasks").select("title, display_title, due_date, done, owner").eq("deal_id", deal.id).eq("owner", "Seller").order("due_date"),
  ]);
  const sellerTasks = tasks ?? [];
  return {
    timeline: buildTimeline(deal, contingencies ?? [], sellerTasks, today),
    todos: sellerTasks.map((t) => ({ title: t.display_title?.trim() || t.title, due_date: t.due_date, done: t.done })),
  };
}

export async function listingPerformance(supabase: SupabaseDb, dealId: string): Promise<ListingPerformance | null> {
  const { data, error } = await supabase.rpc("listing_performance", { p_deal: dealId });
  if (error || !data) return null;
  return data as unknown as ListingPerformance;
}

/** Timeline rows for the portal Timeline component (done / next / upcoming). */
export function timelineItems(t: SellerTimeline): TimelineItem[] {
  return t.milestones.map((m, i) => ({
    title: m.label,
    date: fmtShort(m.date),
    state: m.complete ? "done" : i === t.nextIndex ? "next" : "upcoming",
  }));
}

/** Page heading: "14 days to closing", "Closing today", "Closed". */
export function closingHeadline(deal: Pick<SellerDeal, "status">, coe: string, today: string): string {
  if (deal.status === "closed") return "Closed";
  if (deal.status === "cancelled") return "Sale cancelled";
  const days = diffDays(today, coe);
  if (days > 1) return `${days} days to closing`;
  if (days === 1) return "1 day to closing";
  if (days === 0) return "Closing today";
  return "Closing in progress";
}

/** The hero's countdown as the big number and its words: "14" + "days to closing", or words alone. Reads as closingHeadline. */
export function closingCountdown(deal: Pick<SellerDeal, "status">, coe: string, today: string): { count: string | null; text: string } {
  if (deal.status === "active") {
    const days = diffDays(today, coe);
    if (days > 1) return { count: String(days), text: "days to closing" };
    if (days === 1) return { count: "1", text: "day to closing" };
  }
  return { count: null, text: closingHeadline(deal, coe, today) };
}

const longDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });

/** "Closing Wednesday, December 30"; none for a cancelled sale. */
export function coeLine(status: SellerDeal["status"], coe: string): string | null {
  if (status === "cancelled") return null;
  return `${status === "closed" ? "Close of escrow" : "Closing"} ${longDay(coe)}`;
}

/** Steps done out of all milestones, and the next one; null when the timeline is empty or the sale was cancelled. */
export function saleProgress(
  t: SellerTimeline,
  status: SellerDeal["status"] = "active",
): { done: number; total: number; next: { title: string; date: string } | null } | null {
  if (t.milestones.length === 0 || status === "cancelled") return null;
  const next = t.nextIndex >= 0 ? t.milestones[t.nextIndex] : undefined;
  return {
    done: t.milestones.filter((m) => m.complete).length,
    total: t.milestones.length,
    next: next ? { title: next.label, date: fmtShort(next.date) } : null,
  };
}

/** Open to-dos first, then done ones; each group by due date. */
export function sortTodos(todos: SellerTodo[]): SellerTodo[] {
  const byDue = (a: SellerTodo, b: SellerTodo) => a.due_date.localeCompare(b.due_date);
  return [...todos.filter((t) => !t.done).sort(byDue), ...todos.filter((t) => t.done).sort(byDue)];
}

export interface ListingPhoto {
  src: string;
  alt: string;
}

const STRIP = 4;

/**
 * The seller's listing photos: the first that resolves for the hero, the next
 * four for the strip. Only through resolveListingPhoto (review item 8), and
 * only for our own listing, so no other broker's photo shows without its
 * IDX line (MLS-2).
 */
export function listingPhotos(
  listing: Pick<Listing, "is_own_listing" | "mls_media"> | null,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): { hero: ListingPhoto | null; strip: ListingPhoto[] } {
  if (!listing?.is_own_listing) return { hero: null, strip: [] };
  const photos = [...listing.mls_media]
    .sort((a, b) => a.sort_order - b.sort_order)
    .flatMap((m) => {
      const p = resolveListingPhoto(m, supabaseUrl);
      return p ? [{ src: p.src, description: m.short_description?.trim() || null }] : [];
    })
    .slice(0, 1 + STRIP)
    .map((p, i) => ({ src: p.src, alt: p.description ?? `Listing photo ${i + 1}` }));
  return { hero: photos[0] ?? null, strip: photos.slice(1) };
}

/**
 * The listing behind a sale, for the seller home: photos and the public
 * listing page. Best effort: photos are decoration, so a failed read leaves
 * the page without them instead of failing it.
 */
export async function sellerListing(
  key: string | null,
  load: (key: string) => Promise<Listing | null>,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): Promise<{ hero: ListingPhoto | null; strip: ListingPhoto[]; href: string | null }> {
  const empty = { hero: null, strip: [], href: null };
  if (!key) return empty;
  let listing: Listing | null;
  try {
    listing = await load(key);
  } catch (e) {
    console.error(`seller home: listing ${key} unavailable, showing no photos: ${(e as Error).message}`);
    return empty;
  }
  const photos = listingPhotos(listing, supabaseUrl);
  if (!listing || !photos.hero) return empty;
  return { ...photos, href: listingPath(addressParts(listing)) };
}

export const STATUS_PILL: Record<SellerDeal["status"], { label: string; tone: "green" | "navy" | "outline" }> = {
  active: { label: "In escrow", tone: "green" },
  closed: { label: "Closed", tone: "navy" },
  cancelled: { label: "Cancelled", tone: "outline" },
};

const weekLabel = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

/** "Oct 6" (week starting) labels and bar heights (0–100) for the weekly activity chart. */
export function activityBars(weeks: ListingPerformanceWeek[], metric: "views" | "saves" | "tour_requests" | "open_house_signins" = "views") {
  const max = Math.max(0, ...weeks.map((w) => w[metric]));
  return weeks.map((w) => ({
    label: weekLabel(w.week_start),
    value: w[metric],
    pct: max === 0 ? 0 : Math.round((w[metric] / max) * 100),
  }));
}

export const fmtCount = (n: number) => n.toLocaleString("en-US");

/** Today's date in California (yyyy-mm-dd); servers run on UTC. */
export function pacificToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
