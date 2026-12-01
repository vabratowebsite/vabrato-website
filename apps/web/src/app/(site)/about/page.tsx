import { Button } from "@vabrato/ui/web";
import { AgentPhoto } from "@/components/AgentPhoto";
import { JsonLd } from "@/components/JsonLd";
import { ConnectWithUs } from "@/components/live/ConnectWithUs";
import { ContactInfoBand } from "@/components/live/ContactInfoBand";
import { IdCardGlyph, MailGlyph, PhoneGlyph } from "@/components/live/icons";
import { LiveTitle } from "@/components/live/LiveTitle";
import { PageBanner } from "@/components/live/PageBanner";
import { SocialIcon } from "@/components/live/SocialIcon";
import { VideoTiles } from "@/components/live/VideoTiles";
import { PlayBadge, VideoModal } from "@/components/live/VideoModal";
import { LIVE_IMAGES } from "@/lib/live/media";
import { CSLB_LICENSE } from "@/lib/org";
import { listAgents, publishedVideos } from "@/lib/public/content";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";

// About (live: www.vabrato.com/about-us/). Intro video and copy, Meet
// Vabrato with every team member, contact info, latest videos, newsletter.
// The live page's sold-listings grid is MLS data: it returns here only with
// public_sold on (see /properties).
export const revalidate = 900;

export const metadata = pageMetadata({
  title: "About Vabrato Real Estate Services | Our team",
  description:
    "Vabrato provides clients in San Mateo and Santa Clara Counties buying and selling, free financing help and pre-sale home upgrades. Meet the team.",
  path: "/about",
});

const ABOUT = [
  "We provide clients in San Mateo and Santa Clara Counties quality and flexible professional real estate assistance. This includes traditional services like buying or selling a home plus free financing and help with home upgrades prior to selling so we can maximize a home's value for our clients.",
  "Additionally, we take pride in our extensive San Mateo County real estate market knowledge and professional marketing strategies. These skills make Vabrato very successful with assisting clients in their real estate endeavors resulting in a high rate of client satisfaction - well over 95% of our business comes from referrals.",
];

const excerpt = (s: string, n = 640) =>
  s.length > n ? `${s.slice(0, s.lastIndexOf(" ", n))}...` : s;
const tel = (n: string) => `tel:+1${n.replace(/[^\d]/g, "")}`;

export default async function AboutPage() {
  const [agents, videos] = await Promise.all([listAgents(), publishedVideos(8)]);
  return (
    <>
      <PageBanner
        title="About Vabrato Inc"
        image={LIVE_IMAGES.aboutBanner}
        size="lg"
        crumbs={[{ name: "About Us" }]}
        center
      />

      <section aria-label="About Vabrato" className="mx-auto max-w-[1140px] px-5 pb-10 pt-10">
        <div className="relative aspect-video w-full overflow-hidden bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://i.ytimg.com/vi/IYLONiahfYs/maxresdefault.jpg" alt="" className="h-full w-full object-cover" />
          <VideoModal
            youtubeId="IYLONiahfYs"
            title="About Vabrato Real Estate Client Services"
            className="absolute inset-0 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
          >
            <PlayBadge />
          </VideoModal>
        </div>
        <div className="live-copy mt-8 space-y-5">
          {ABOUT.map((p) => (
            <p key={p.slice(0, 20)}>{p}</p>
          ))}
        </div>
      </section>

      <section aria-labelledby="team-h" className="pb-10 pt-12">
        <div className="mb-14 text-center">
          <LiveTitle title="Meet Vabrato" accentWords={1} line="left" id="team-h" />
        </div>
        {agents.length === 0 ? (
          <p className="live-copy text-center">Team profiles are coming soon.</p>
        ) : (
          <ul className="mx-auto max-w-[1140px] space-y-24 px-5">
            {agents.map((a, i) => {
              const [first, ...rest] = a.display_name.split(" ");
              const flip = i % 2 === 1;
              const licenses = [
                a.license_number ? `CA DRE Lic. # ${a.license_number}` : null,
                CSLB_LICENSE.holder === a.display_name ? `GC Lic. # ${CSLB_LICENSE.number}` : null,
              ].filter(Boolean);
              return (
                <li key={a.slug} className="relative">
                  <div
                    className={`grid items-start gap-8 lg:grid-cols-[1fr_350px] ${flip ? "lg:grid-cols-[350px_1fr]" : ""}`}
                  >
                    <div className={`${flip ? "lg:order-2" : ""} pb-4 lg:pb-[84px]`}>
                      <h3 className="font-display text-[30px] font-bold uppercase leading-none tracking-[0.02em] text-navy">
                        {first} <span className="text-[#282828]">{rest.join(" ")}</span>
                      </h3>
                      <p className="live-subtitle mt-3 !text-[18px]">{a.title}</p>
                      <p className="live-copy mt-5 whitespace-pre-line text-[13px] leading-[1.75]">
                        {excerpt(a.history || a.outlook || a.bio)}
                      </p>
                      <div className="mt-7 flex flex-wrap items-center gap-6">
                        <Button href={`/team/${a.slug}`} size="sm">
                          Read more<span className="sr-only">: {a.display_name}</span>
                        </Button>
                        {a.social_links.length > 0 && (
                          <ul className="flex gap-2">
                            {a.social_links.map((s) => (
                              <li key={s.href}>
                                <a
                                  href={s.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-navy text-white hover:bg-gold hover:text-navy"
                                >
                                  <SocialIcon network={s.network} size={13} />
                                  <span className="sr-only">
                                    {a.display_name} on {s.network} (opens in a new tab)
                                  </span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                    <div
                      className={`aspect-[439/506] overflow-hidden bg-[#f1f1f3] ${flip ? "lg:order-1" : ""}`}
                    >
                      <AgentPhoto name={a.display_name} path={a.photo_path} slug={a.slug} />
                    </div>
                  </div>
                  <ul
                    className={`relative z-10 mt-4 flex flex-wrap items-center gap-x-8 gap-y-2 bg-navy px-6 py-5 font-body text-[12px] tracking-[0.08em] text-white lg:-mt-[60px] lg:w-[calc(100%-290px)] ${flip ? "lg:ml-auto" : ""}`}
                  >
                    {licenses.length > 0 && (
                      <li className="flex items-center gap-2">
                        <IdCardGlyph size={14} className="text-gold" />
                        {licenses.join(" | ")}
                      </li>
                    )}
                    {a.phone && (
                      <li>
                        <a href={tel(a.phone)} className="flex items-center gap-2 hover:text-gold">
                          <PhoneGlyph size={12} className="text-gold" />
                          {a.phone}
                        </a>
                      </li>
                    )}
                    {a.email && (
                      <li className="lg:ml-auto">
                        <a
                          href={`mailto:${a.email}`}
                          className="flex items-center gap-2 hover:text-gold"
                        >
                          <MailGlyph size={13} className="text-gold" />
                          {a.email}
                        </a>
                      </li>
                    )}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ContactInfoBand />

      {videos.length > 0 && (
        <section aria-labelledby="about-videos-h" className="mx-auto max-w-[1140px] px-5 pb-16">
          <div className="mb-10 text-center">
            <LiveTitle title="Latest videos" accentWords={1} id="about-videos-h" />
          </div>
          <VideoTiles items={videos.map((v) => ({ youtubeId: v.youtube_id, title: v.title }))} />
          <div className="mt-10 flex justify-center">
            <Button href="/latest-video">View all videos</Button>
          </div>
        </section>
      )}

      <ConnectWithUs />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "About", path: "/about" },
        ])}
      />
    </>
  );
}
