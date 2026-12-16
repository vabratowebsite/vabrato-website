import Link from "next/link";
import { redirect } from "next/navigation";
import { Button, KpiTile, NextUpCard, Panel, PanelAction, Pill, SaleHero, Timeline, TodoStateList, WiringBanner, cx, focusLight } from "@vabrato/ui/web";
import { fmtShort } from "@vabrato/lib";
import { MlsAttribution } from "@/components/MlsAttribution";
import { getListing, mlsLastUpdated } from "@/lib/public/listings";
import { ListingPhotoStrip } from "@/member/components/ListingPhotoStrip";
import { MemberShell } from "@/member/components/MemberShell";
import { sells } from "@/member/roles";
import {
  STATUS_PILL,
  closingCountdown,
  closingHeadline,
  coeLine,
  dealTimeline,
  fmtCount,
  listingPerformance,
  pacificToday,
  pickDeal,
  saleProgress,
  sellerDeals,
  sellerListing,
  sortTodos,
  timelineItems,
} from "@/member/seller";
import { requirePortalMember } from "@/member/session";

export const metadata = { title: "My sale" };

const money = (n: number) => `$${Number(n).toLocaleString("en-US")}`;

// Seller portal home (redesign stage 2): "when do we close and what is next".
// The hero (countdown, closing date, steps done, the home's photo), the
// wiring banner straight under it, the next step, the seller's to-dos
// (read-only: staff mark them done), the listing's numbers and photos, the
// full timeline. RLS: only deals this member is on; listing photos are IDX
// (the public listing page's reader) and only for our own listing.
export default async function SellerHome({ searchParams }: { searchParams: Promise<{ deal?: string }> }) {
  const member = await requirePortalMember("/my/seller");
  if (!sells(member.role)) redirect("/my/buyer");
  const { deal: requested } = await searchParams;
  const deals = await sellerDeals(member.supabase);
  const deal = pickDeal(deals, requested);

  if (!deal) {
    return (
      <MemberShell member={member} role={member.role} current="seller" eyebrow="Seller portal" title="Selling with Vabrato">
        <Panel title="No sale on file yet">
          <div className="space-y-4 font-body text-body text-ink">
            <p>
              When your agent adds you to a transaction, your sale timeline appears here. Make sure they use this email address: <strong>{member.profile.email}</strong>.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button href="/sell" variant="navy" underline={false}>
                Get a home valuation
              </Button>
              <Button href="/transform">Pre-sale projects</Button>
            </div>
          </div>
        </Panel>
      </MemberShell>
    );
  }

  const today = pacificToday();
  const [{ timeline, todos }, perf, lastUpdated, listing] = await Promise.all([
    dealTimeline(member.supabase, deal, today),
    deal.listing_key ? listingPerformance(member.supabase, deal.id) : Promise.resolve(null),
    deal.listing_key ? mlsLastUpdated() : Promise.resolve(null),
    sellerListing(deal.listing_key, getListing),
  ]);
  const linked = perf?.linked ? perf : null;
  const progress = saleProgress(timeline, deal.status);
  const next = deal.status === "active" ? progress?.next : null;
  const showsMls = Boolean(linked || listing.hero || listing.strip.length > 0);

  return (
    <MemberShell
      member={member}
      role={member.role}
      current="seller"
      title={closingHeadline(deal, timeline.coe, today)}
      hero={
        <SaleHero
          eyebrow={`Seller portal · ${deal.address}`}
          {...closingCountdown(deal, timeline.coe, today)}
          dateLine={coeLine(deal.status, timeline.coe)}
          status={STATUS_PILL[deal.status]}
          progress={progress && { done: progress.done, total: progress.total }}
          photo={listing.hero}
        />
      }
    >
      <WiringBanner salePrice={deal.sale_price != null ? money(deal.sale_price) : undefined} />

      {deal.is_test && (
        <p className="flex flex-wrap items-center gap-2 border border-gold bg-gold-50 px-4 py-3 font-body text-body-sm text-gold-ink">
          <Pill tone="gold">Test sale</Pill>
          Made-up details, for trying the portal. Nothing here is a real sale.
        </p>
      )}

      {deals.length > 1 && (
        <nav aria-label="Your sales" className="flex flex-wrap gap-2 font-body text-body-sm">
          {deals.map((d) => (
            <Link
              key={d.id}
              href={`/my/seller?deal=${d.id}`}
              aria-current={d.id === deal.id ? "page" : undefined}
              className={cx("flex min-h-[44px] items-center border px-3 py-2", d.id === deal.id ? "border-navy bg-navy text-white" : "border-line bg-white text-navy underline", focusLight)}
            >
              {d.address}
            </Link>
          ))}
        </nav>
      )}

      <div className={cx("grid gap-6", next && "lg:grid-cols-2 lg:items-start")}>
        {next && <NextUpCard title={next.title} date={next.date} />}
        <Panel title="Your to-dos">
          {todos.length > 0 ? (
            <div className="space-y-3">
              <TodoStateList label="Your to-dos" items={sortTodos(todos).map((t) => ({ title: t.title, due: fmtShort(t.due_date), done: t.done }))} />
              <p className="font-body text-caption text-muted">
                Your Vabrato team checks these off as they&apos;re done. Questions?{" "}
                <Link href="/my/messages" className="text-navy underline">
                  Message the team
                </Link>
                .
              </p>
            </div>
          ) : (
            <p className="font-body text-body text-ink">Nothing for you to do right now. We&apos;ll add anything that needs you here.</p>
          )}
        </Panel>
      </div>

      {linked && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiTile value={fmtCount(linked.totals.views)} label="Listing views" />
          <KpiTile value={fmtCount(linked.totals.saves)} label="Saves" />
          <KpiTile value={fmtCount(linked.totals.tour_requests)} label="Tour requests" />
          <KpiTile value={fmtCount(linked.totals.open_house_signins)} label="Open-house visitors" />
        </div>
      )}

      <ListingPhotoStrip photos={listing.strip} href={listing.href} />

      <Panel title="Your sale timeline" action={<PanelAction href={`/api/my/seller/calendar?deal=${deal.id}`}>Add to calendar</PanelAction>}>
        <div className="space-y-4">
          <Timeline items={timelineItems(timeline)} label={`Sale timeline for ${deal.address}`} />
          <p className="font-body text-caption text-muted">Dates come from your contract. Weekends and federal holidays are skipped automatically.</p>
        </div>
      </Panel>

      {showsMls && <MlsAttribution lastUpdated={lastUpdated} />}
    </MemberShell>
  );
}
