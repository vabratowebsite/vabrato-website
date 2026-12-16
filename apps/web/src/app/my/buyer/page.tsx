import Link from "next/link";
import { redirect } from "next/navigation";
import { Button, Panel, PanelAction, PortalBand, PursuitCard, StatLinks, cx, focusLight } from "@vabrato/ui/web";
import { MlsAttribution } from "@/components/MlsAttribution";
import { listingTitle } from "@/lib/format";
import { mlsLastUpdated } from "@/lib/public/listings";
import { alertFeed, unseenAlertCount } from "@/member/alerts";
import { greeting, isNewBuyer, openTourCount, orderPursuits, pursuingCount, pursuitViews, type TrackedHome } from "@/member/buyer";
import { AlertFeed } from "@/member/components/AlertFeed";
import { MemberShell } from "@/member/components/MemberShell";
import { TrackForm } from "@/member/components/TrackForm";
import { cards, savedListings } from "@/member/listings";
import { buys } from "@/member/roles";
import { requirePortalMember } from "@/member/session";

export const metadata = { title: "Buying" };

const FEED = 20; // latest alerts read: three show, all feed the cards' price badges

// Buyer portal home (redesign stage 3): "where does each home stand and what
// changed". The band (greeting, four linked numbers), the homes the buyer is
// pursuing as cards, Track a home behind a button, the three latest changes;
// first steps for a buyer with nothing yet. RLS: the buyer's own rows; card
// data is IDX (listing_cards), photos only through resolveListingPhoto.
export default async function BuyerHome() {
  const member = await requirePortalMember("/my/buyer");
  if (!buys(member.role)) redirect("/my/seller");
  const first = member.profile.full_name.split(/\s+/)[0] || undefined;
  const [saved, searches, feed, newCount, tracked, tours, lastUpdated] = await Promise.all([
    savedListings(member.supabase),
    member.supabase.from("saved_searches").select("id", { count: "exact", head: true }),
    alertFeed(member.supabase, FEED),
    unseenAlertCount(member.supabase),
    member.supabase.from("tracked_properties").select("id, address, status, listing_key").eq("buyer_id", member.profile.id).order("created_at", { ascending: false }),
    member.supabase.rpc("my_tour_requests"),
    mlsLastUpdated(),
  ]);
  const homes: TrackedHome[] = orderPursuits(tracked.data ?? []);
  const keys = [...new Set(homes.map((h) => h.listing_key).filter((k): k is string => Boolean(k)))];
  const views = pursuitViews(homes, keys.length ? await cards(member.supabase, keys) : [], feed);
  const tourRows = tours.data ?? [];
  const isNew = isNewBuyer({ saved: saved.keys.length, searches: searches.count ?? 0, tracked: homes.length, tours: tourRows.length });
  const changes = feed.slice(0, 3);
  const trackedKeys = new Set(keys);
  const trackable = saved.rows
    .filter((r) => !trackedKeys.has(r.listing_key))
    .map((r) => ({ key: r.listing_key, label: `${listingTitle(r)}${r.address_display && r.city ? `, ${r.city}` : ""}` }));
  const showsMls = views.some((v) => v.priceLine !== null) || (!isNew && changes.length > 0);
  const title = greeting(first);

  const track = (
    <details className="group">
      <summary
        className={cx(
          "inline-flex min-h-[44px] cursor-pointer list-none items-center border border-navy bg-white px-4 font-body text-label font-medium uppercase tracking-label text-navy [&::-webkit-details-marker]:hidden",
          focusLight,
        )}
      >
        Track a home
        <span aria-hidden="true" className="ml-2 group-open:hidden">
          +
        </span>
        <span aria-hidden="true" className="ml-2 hidden group-open:inline">
          −
        </span>
      </summary>
      <div className="mt-4 border border-line bg-white p-4 md:p-6">
        <TrackForm saved={trackable} />
      </div>
    </details>
  );

  return (
    <MemberShell
      member={member}
      role={member.role}
      current="buyer"
      title={title}
      hero={
        <PortalBand eyebrow="Buyer portal" title={title}>
          {!isNew && (
            <StatLinks
              tone="dark"
              LinkComponent={Link}
              items={[
                { key: "saved", value: String(saved.keys.length), label: "Saved homes", href: "/my/saved" },
                { key: "new", value: String(newCount), label: "New updates", href: "/my/alerts", highlight: newCount > 0 },
                { key: "tours", value: String(openTourCount(tourRows)), label: "Tours", href: "/my/tours" },
                { key: "pursuing", value: String(pursuingCount(homes)), label: "Pursuing", href: "#pursuing" },
              ]}
            />
          )}
        </PortalBand>
      }
    >
      {isNew ? (
        <Panel title="Get started">
          <div className="space-y-6">
            <ol className="list-decimal space-y-4 pl-5 font-body text-body text-ink marker:font-medium marker:text-navy">
              <li className="space-y-2 pl-1">
                <p>Search homes for sale on the Peninsula, on a map or a list.</p>
                <Button href="/search" variant="navy" underline={false}>
                  Search homes
                </Button>
              </li>
              <li className="pl-1">Tap the heart on a home to save it, and choose &ldquo;Save search&rdquo; to hear about new matches and price changes.</li>
              <li className="pl-1">Found a home somewhere else? Track it here, and your agent sees where you stand.</li>
            </ol>
            {track}
          </div>
        </Panel>
      ) : (
        <>
          <section id="pursuing" aria-labelledby="pursuing-heading" className="scroll-mt-24 space-y-4">
            <h2 id="pursuing-heading" className="font-subhead text-subhead-md text-navy">
              Homes I&apos;m pursuing
            </h2>
            {views.length > 0 ? (
              <ul className="grid list-none gap-4 lg:grid-cols-2">
                {views.map((v) => (
                  <li key={v.id}>
                    <PursuitCard {...v} LinkComponent={Link} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-body text-body text-ink">Track the homes you&apos;re considering, and each one shows here with where it stands, from watching to purchased.</p>
            )}
            {track}
          </section>

          <Panel title="What changed" action={changes.length ? <PanelAction href="/my/alerts">All activity</PanelAction> : undefined}>
            <AlertFeed items={changes} emptyText="New listings that match your saved searches, and price changes on your saved homes, will show up here." />
          </Panel>
        </>
      )}

      {showsMls && <MlsAttribution lastUpdated={lastUpdated} />}
    </MemberShell>
  );
}
