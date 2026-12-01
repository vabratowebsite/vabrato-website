import {
  BeforeAfterSlider,
  Button,
  FAQAccordion,
  ListingCard,
  ListingPhotoPlaceholder,
  NeighborhoodTiles,
  PortalPitch,
  SectionTitle,
  SoldTile,
  StatStrip,
} from "@vabrato/ui/web";
import { HeroSearch } from "@/components/home/HeroSearch";
import { HeroVideo } from "@/components/live/HeroVideo";
import { LatestNews } from "@/components/live/LatestNews";
import { LatestVideos } from "@/components/live/LatestVideos";
import { LiveTestimonials } from "@/components/live/LiveTestimonials";
import { LiveTitle } from "@/components/live/LiveTitle";
import { SocialRail } from "@/components/live/SocialRail";
import { PlayBadge, VideoModal } from "@/components/live/VideoModal";
import { MlsAttribution } from "@/components/MlsAttribution";
import { cityLine, formatPrice } from "@/lib/format";
import {
  FEATURED_CITIES,
  HOME_FAQ,
  LATEST_NEWS,
  LATEST_VIDEOS,
  MEET,
  PORTAL_POINTS,
  WELCOME,
} from "@/lib/home-content";
import { toCardProps } from "@/lib/listing-view";
import { HERO_VIDEO, LIVE_IMAGES } from "@/lib/live/media";
import { mergePosts } from "@/lib/live/posts";
import { latestPosts, publishedTestimonials, publishedVideos } from "@/lib/public/content";
import {
  featuredPins,
  flagEnabled,
  listCities,
  mlsLastUpdated,
  ownSoldListings,
  pickFeatured,
  searchListings,
} from "@/lib/public/listings";
import { DEFAULT_FILTERS } from "@/lib/search-params";
import { pageMetadata } from "@/lib/seo";

// Home, in the www.vabrato.com design and section order: hero video and
// social rail, Sold listings / For sale, Welcome, Meet Vabrato, We can
// transform your home, What our clients are saying, Latest videos, Latest
// news & events, Sold properties. The new site's sections sit between them:
// home search, featured listings, track record, client portal, neighborhoods
// and FAQ. MLS-derived sections: featured listings (IDX, MLS-1/2; staff pins
// first), sold properties (public_sold) and track record (public_stats +
// public_sold) (MLS-10). Content sections render only when something is
// published.
export const revalidate = 900;

export const metadata = pageMetadata({
  title: "Vabrato Real Estate Services | San Carlos and Peninsula real estate",
  description:
    "Peninsula real estate from brokers with a law degree and a general contractor's license. Search homes in San Mateo and Santa Clara Counties.",
  path: "/",
});

const placeholderPhoto = (label: string, tint: "slate" | "steel" | "mauve" = "slate") => (
  <ListingPhotoPlaceholder tint={tint} label={label} />
);

export default async function HomePage() {
  const [cities, pins, own, latest, showSold, showStats, posts, testimonials, videos, lastUpdated] =
    await Promise.all([
      listCities(),
      featuredPins(),
      searchListings(DEFAULT_FILTERS, { pageSize: 3, ownOnly: true }),
      searchListings(DEFAULT_FILTERS, { pageSize: 6 }),
      flagEnabled("public_sold"),
      flagEnabled("public_stats"),
      latestPosts(3),
      publishedTestimonials(10),
      publishedVideos(10),
      mlsLastUpdated(),
    ]);
  const sold = showSold ? await ownSoldListings(4) : [];

  // Featured: staff pins first (S6), then our listings, then the newest others.
  const featured = pickFeatured(pins, own.rows, latest.rows);

  const recentSales = sold.filter(
    (s) => s.close_date && Date.parse(s.close_date) > Date.now() - 365 * 86_400_000,
  );
  const trackRecord =
    showStats && sold.length
      ? [
          {
            value: formatPrice(Math.max(...sold.map((s) => s.close_price ?? 0))),
            label: "Top sale",
          },
          { value: String(recentSales.length), label: "Sales, last 12 months" },
          { value: String(new Set(sold.map((s) => s.city)).size), label: "Peninsula cities" },
        ]
      : null;

  // Live: SOLD LISTINGS / FOR SALE. Sold appears only while public_sold is on.
  const quickLinks = showSold
    ? [
        { label: "Sold listings", href: "/properties#sold" },
        { label: "For sale", href: "/properties" },
      ]
    : [
        { label: "For sale", href: "/properties" },
        { label: "Open houses", href: "/open-houses" },
      ];

  const news = mergePosts(posts, 3).map((p) => ({
    title: p.title,
    excerpt: p.excerpt,
    href: `/insights/${p.slug}`,
    cover: p.cover,
  }));

  const tiles = FEATURED_CITIES.map((slug) => cities.find((c) => c.slug === slug))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .map((c, i) => ({
      name: c.name,
      href: `/neighborhoods/${c.slug}`,
      image: placeholderPhoto(
        `${c.name} photo (placeholder)`,
        (["slate", "steel", "mauve"] as const)[i % 3],
      ),
    }));

  return (
    <>
      <h1 className="sr-only">Vabrato Real Estate Services</h1>
      <SocialRail />
      <HeroVideo src={HERO_VIDEO} poster={LIVE_IMAGES.heroPoster} />

      <nav aria-label="Quick links" className="mx-auto max-w-[1140px] px-4 pb-6 pt-8 lg:pt-[68px]">
        <ul className="flex flex-col items-center justify-center gap-5 sm:flex-row sm:gap-[30px]">
          {quickLinks.map((l) => (
            <li key={l.href} className="w-full sm:w-auto">
              <a
                href={l.href}
                className="group relative flex h-[88px] w-full items-center justify-center border border-[#a7a7a7]/60 font-body text-[17px] uppercase tracking-[0.14em] text-[#181818] hover:bg-navy hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:w-[360px] sm:text-[15px]"
              >
                {l.label}
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-1/2 h-[2px] w-[62%] -translate-x-1/2 bg-[#181818] group-hover:bg-white"
                />
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* New: home search (Buy tab of the old hero), styled to sit quietly under the buttons. */}
      <section aria-label="Search homes" className="mx-auto max-w-[1140px] px-4 pb-4">
        <div className="mx-auto max-w-[900px] border border-[#e4e4e8] bg-white p-4 md:p-5">
          <HeroSearch cities={cities} />
        </div>
      </section>

      {/* Welcome */}
      <section
        aria-labelledby="welcome-h"
        className="mx-auto grid max-w-[1440px] items-center gap-10 px-5 pb-12 pt-16 lg:grid-cols-[1fr_591px] lg:gap-[78px] lg:pb-[50px] lg:pl-[150px] lg:pr-[163px] lg:pt-[110px]"
      >
        <div className="order-2 text-center lg:order-1 lg:text-left">
          <LiveTitle title={WELCOME.title} line="left" id="welcome-h" />
          <p className="live-subtitle mt-7">{WELCOME.subtitle}</p>
          <div className="live-copy mt-7 space-y-6">
            {WELCOME.body.map((p) => (
              <p key={p.slice(0, 20)}>{p}</p>
            ))}
          </div>
          <div className="mt-8">
            <Button href="/about">Meet the team</Button>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={LIVE_IMAGES.welcome}
          alt="Mark Martinho and Viv Kelvin of Vabrato Real Estate Services"
          width={591}
          height={394}
          className="order-1 h-auto w-full lg:order-2"
        />
      </section>

      {/* Meet Vabrato */}
      <section
        aria-labelledby="meet-h"
        className="mx-auto grid max-w-[1440px] items-center gap-10 px-5 py-10 lg:grid-cols-[615px_1fr] lg:gap-[64px] lg:pl-[90px] lg:pr-0"
      >
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={LIVE_IMAGES.meetVideo}
            alt=""
            width={615}
            height={433}
            loading="lazy"
            className="h-auto w-full"
          />
          <VideoModal
            youtubeId={MEET.youtubeId}
            title={MEET.videoTitle}
            className="absolute inset-0 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
          >
            <PlayBadge />
          </VideoModal>
        </div>
        <div className="text-center lg:pr-[150px] lg:text-left">
          <LiveTitle title={MEET.title} accentWords={1} line="right" id="meet-h" />
          <p className="live-subtitle mt-7">{MEET.subtitle}</p>
          <p className="live-copy mt-7 max-w-[520px] lg:mx-0">{MEET.body}</p>
          <div className="mt-8">
            <Button href="/about">Our team</Button>
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section aria-label="Featured listings" className="mx-auto max-w-[1140px] px-5 py-16">
          <SectionTitle
            title="Featured listings"
            accentWords={1}
            action={{ label: "View all for sale", href: "/search" }}
          />
          <ul className="grid gap-4 md:grid-cols-3">
            {featured.map((r) => (
              <li key={r.listing_key}>
                <ListingCard {...toCardProps(r)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {trackRecord && (
        <StatStrip eyebrow="Live from MLSListings" title="Our track record" stats={trackRecord} />
      )}

      {/* We can transform your home */}
      <section aria-labelledby="transform-h" className="pt-16 lg:pt-[90px]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-6 px-5 pb-8 text-center lg:justify-start lg:px-[71px] lg:text-left">
          <h2
            id="transform-h"
            className="font-display text-[34px] font-bold uppercase leading-[1.1] tracking-[0.02em] text-navy md:text-[46px] lg:text-[54.7px]"
          >
            We can <span className="text-[#282828]">transform your home</span>
          </h2>
          <span aria-hidden="true" className="hidden h-px flex-1 bg-[#dcdcdc] lg:block" />
          <Button href="/transform">View all</Button>
        </div>
        <BeforeAfterSlider
          label="Before and after: Seminole Way dining room"
          aspectClassName="aspect-[3/2]"
          showLabels={false}
          handle="light"
          before={
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={LIVE_IMAGES.transformBefore}
              alt="Dining room before the Vabrato remodel"
              className="h-full w-full object-cover"
            />
          }
          after={
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={LIVE_IMAGES.transformAfter}
              alt="The same dining room after the Vabrato remodel"
              className="h-full w-full object-cover"
            />
          }
        />
        <div
          aria-hidden="true"
          className="grid grid-cols-2 px-5 pt-5 font-[Georgia,'Times_New_Roman',serif] text-[18px] font-bold text-[#181818] lg:px-[50px]"
        >
          <span className="border-l border-[#999] pl-3">Before</span>
          <span className="border-l border-[#999] pl-3">After</span>
        </div>
      </section>

      <div className="pt-20 lg:pt-[120px]">
        <LiveTestimonials
          items={testimonials.map((t) => ({ quote: t.quote, author: t.author_display }))}
          background={LIVE_IMAGES.testimonialsBg}
          photo={LIVE_IMAGES.testimonialsPhoto}
        />
      </div>

      <LatestVideos
        items={videos.map((v) => ({ youtubeId: v.youtube_id, title: v.title }))}
        subtitle={LATEST_VIDEOS.subtitle}
        body={LATEST_VIDEOS.body}
      />

      <LatestNews posts={news} subtitle={LATEST_NEWS.subtitle} body={LATEST_NEWS.body} />

      {sold.length > 0 && (
        <section aria-labelledby="sold-h" className="pt-16 lg:pt-[60px]">
          <div className="pb-10 text-center">
            <LiveTitle title="Sold properties" accentWords={1} line="right" id="sold-h" />
          </div>
          <ul className="grid md:grid-cols-2">
            {sold.map((s) => (
              <li key={s.listing_key}>
                <SoldTile
                  address={s.street ?? `Home in ${s.city ?? "the area"}`}
                  detail={`${cityLine(s)} · Sold ${formatPrice(s.close_price)}`}
                  href="/properties#sold"
                />
              </li>
            ))}
          </ul>
          <div className="mt-10 flex justify-center">
            <Button href="/properties#sold">View more properties</Button>
          </div>
        </section>
      )}

      <div className="mx-auto max-w-[1140px] space-y-20 px-5 py-20">
        <PortalPitch
          title="Your move, in one place."
          points={PORTAL_POINTS}
          media={
            <div className="aspect-[4/3]">
              {placeholderPhoto("Portal screenshot (placeholder)", "steel")}
            </div>
          }
          primary={{ label: "Create free account", href: "/join" }}
          secondary={{ label: "How it works", href: "/join" }}
        />

        <section aria-label="Neighborhoods">
          <SectionTitle
            title="Neighborhoods"
            action={{ label: "All areas", href: "/neighborhoods" }}
          />
          <NeighborhoodTiles items={tiles} />
        </section>

        <section aria-labelledby="faq-heading" className="grid gap-10 md:grid-cols-[1fr_2fr]">
          <div>
            <p className="font-body text-[13px] uppercase tracking-[0.4em] text-[#666]">
              Answers from our brokers
            </p>
            <h2
              id="faq-heading"
              className="mt-3 font-display text-[34px] font-bold uppercase leading-[1.1] text-navy md:text-[42px]"
            >
              Peninsula real estate, <span className="text-[#282828]">answered.</span>
            </h2>
          </div>
          <FAQAccordion items={HOME_FAQ.map((f) => ({ question: f.q, answer: f.a }))} />
        </section>

        <MlsAttribution lastUpdated={lastUpdated} />
      </div>
    </>
  );
}
