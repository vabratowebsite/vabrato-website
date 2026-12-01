import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button, FAQAccordion, SectionTitle } from "@vabrato/ui/web";
import { LeadForm } from "@/components/forms/LeadForm";
import { SelectField, TextArea } from "@/components/forms/fields";
import { AgentPhoto } from "@/components/AgentPhoto";
import { JsonLd } from "@/components/JsonLd";
import { MlsAttribution } from "@/components/MlsAttribution";
import { ResultsGrid } from "@/components/search/results";
import { ConnectWithUs } from "@/components/live/ConnectWithUs";
import { CheckCircleGlyph, IdCardGlyph, MailGlyph, PhoneGlyph } from "@/components/live/icons";
import { PageBanner } from "@/components/live/PageBanner";
import { SocialIcon } from "@/components/live/SocialIcon";
import { PlayBadge, VideoModal } from "@/components/live/VideoModal";
import { LIVE_IMAGES } from "@/lib/live/media";
import { CSLB_LICENSE } from "@/lib/org";
import { getAgent } from "@/lib/public/content";
import { listingsByAgent, mlsLastUpdated } from "@/lib/public/listings";
import { breadcrumbJsonLd, faqJsonLd, pageMetadata, personJsonLd } from "@/lib/seo";

// Agent profile, in the layout of www.vabrato.com/agents/<slug>/: photo,
// "About" name block, navy contact box with licenses, My Outlook on Life,
// My Skills at Work for You beside Send Me a Message, My History, Connect
// With Us. New: video, listings by agent ID, Ask <agent> FAQ, Book a call.
// License number next to the contact details (review item 2). Sales and
// live stats stay hidden until public_sold / public_stats (MLS-10). No
// review markup.
export const revalidate = 900;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const agent = await getAgent((await params).slug);
  if (!agent) return { title: "Agent not found | Vabrato" };
  return pageMetadata({
    title: `${agent.display_name}, ${agent.title} | Vabrato Real Estate Services`,
    description: `${agent.display_name} is a ${agent.title.toLowerCase()} with Vabrato Real Estate Services in San Carlos, CA.`,
    path: `/team/${agent.slug}`,
  });
}

const tel = (n: string) => `tel:+1${n.replace(/[^\d]/g, "")}`;

export default async function AgentPage({ params }: Props) {
  const agent = await getAgent((await params).slug);
  if (!agent) notFound();
  const [first, ...rest] = agent.display_name.split(" ");
  const listings = agent.mls_member_id ? await listingsByAgent(agent.mls_member_id) : [];
  const lastUpdated = listings.length ? await mlsLastUpdated() : null;
  const path = `/team/${agent.slug}`;
  const licenses = [
    agent.license_number ? `CA DRE Lic. # ${agent.license_number}` : null,
    CSLB_LICENSE.holder === agent.display_name ? `GC Lic. # ${CSLB_LICENSE.number}` : null,
  ].filter(Boolean);

  return (
    <>
      <PageBanner
        title={agent.display_name}
        image={LIVE_IMAGES.agentBanner}
        size="md"
        crumbs={[{ name: "About", href: "/about" }, { name: agent.display_name }]}
        showTitle={false}
      />

      <section
        aria-labelledby="agent-h"
        className="mx-auto grid max-w-[1140px] gap-10 px-5 pt-2 lg:grid-cols-[440px_1fr] lg:gap-0"
      >
        <div className="aspect-[440/506] overflow-hidden bg-[#f1f1f3]">
          <AgentPhoto name={agent.display_name} path={agent.photo_path} slug={agent.slug} eager />
        </div>
        <div className="lg:-ml-[52px] lg:pt-[18px]">
          <div className="lg:pl-[100px]">
            <p className="font-body text-[16px] uppercase tracking-[0.6em] text-[#666]">About</p>
            <h1
              id="agent-h"
              className="mt-2 font-display text-[40px] font-bold uppercase leading-[1.05] tracking-[0.02em] text-navy md:text-[55px]"
            >
              <span className="relative inline-block">
                {first}
                <span
                  aria-hidden="true"
                  className="absolute left-[calc(100%+20px)] top-1/2 hidden h-px w-[100vw] bg-[#dcdcdc] lg:block"
                />
              </span>
              <br />
              <span className="text-[#282828]">{rest.join(" ")}</span>
            </h1>
            <p className="live-subtitle mt-5 !text-[20px]">{agent.title}</p>
          </div>
          <div className="relative z-10 mt-8 bg-navy px-7 py-8 text-white md:px-[50px] md:py-[40px]">
            <ul className="space-y-3 font-body text-[15px] tracking-[0.08em]">
              <li className="flex items-center gap-3">
                <IdCardGlyph size={17} className="text-gold" />
                {licenses.length ? licenses.join(" | ") : "DRE license # (to be added)"}
              </li>
              <li className="flex flex-wrap gap-x-10 gap-y-3">
                {agent.phone && (
                  <a href={tel(agent.phone)} className="flex items-center gap-3 hover:text-gold">
                    <PhoneGlyph size={15} className="text-gold" />
                    {agent.phone}
                  </a>
                )}
                {agent.email && (
                  <a
                    href={`mailto:${agent.email}`}
                    className="flex items-center gap-3 hover:text-gold"
                  >
                    <MailGlyph size={16} className="text-gold" />
                    {agent.email}
                  </a>
                )}
              </li>
            </ul>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-5">
              <ul className="flex gap-3">
                {agent.social_links.map((s) => (
                  <li key={s.href}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/50 text-white hover:bg-white hover:text-navy"
                    >
                      <SocialIcon network={s.network} size={14} />
                      <span className="sr-only">
                        {agent.display_name} on {s.network} (opens in a new tab)
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3">
                <Button
                  href={`/contact?agent=${agent.slug}&topic=call`}
                  variant="ghost-dark"
                  size="sm"
                >
                  Book a call
                </Button>
                <Button href="#contact" variant="ghost-dark" size="sm">
                  Contact {first}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1140px] space-y-16 px-5 py-16">
        {(agent.outlook || agent.bio) && (
          <section aria-labelledby="outlook" className="max-w-[540px]">
            <h2 id="outlook" className="live-subtitle">
              My Outlook on Life
            </h2>
            <p className="live-copy mt-5 whitespace-pre-line text-[13px] leading-[1.75]">
              {agent.outlook || agent.bio}
            </p>
          </section>
        )}

        <div className="grid gap-12 lg:grid-cols-2">
          <section aria-labelledby="skills">
            {agent.skills.length > 0 && (
              <>
                <h2 id="skills" className="live-subtitle">
                  My Skills at Work for You
                </h2>
                <ul className="mt-6 space-y-5">
                  {agent.skills.map((s) => (
                    <li key={s.title} className="flex gap-4">
                      <CheckCircleGlyph size={22} className="mt-[-2px] shrink-0 text-[#3c8b3c]" />
                      <span>
                        <strong className="block font-body text-[13px] font-medium uppercase tracking-[0.05em] text-[#282828]">
                          {s.title}
                        </strong>
                        {s.detail && (
                          <span className="live-copy block text-[13px]">{s.detail}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section
            id="contact"
            aria-labelledby="contact-heading"
            className="relative bg-cover bg-center px-6 py-10 md:px-12"
            style={{ backgroundImage: `url("${LIVE_IMAGES.messageBg}")` }}
          >
            <div aria-hidden="true" className="absolute inset-0 bg-white/85" />
            <div className="relative">
              <h2
                id="contact-heading"
                className="text-center font-display text-[34px] font-bold uppercase leading-[1.05] tracking-[0.02em] text-navy md:text-[45px]"
              >
                Send me
                <br />
                <span className="text-[#282828]">a message</span>
              </h2>
              <div className="mt-8">
                <LeadForm kind="contact" submitLabel="Send">
                  <input type="hidden" name="agent" value={agent.slug} />
                  <SelectField label="I'm interested in" name="topic" defaultValue="buying">
                    <option value="buying">Buying</option>
                    <option value="selling">Selling</option>
                    <option value="home-value">Home value</option>
                    <option value="other">Something else</option>
                  </SelectField>
                  <TextArea label="Message" name="message" />
                </LeadForm>
              </div>
            </div>
          </section>
        </div>

        {agent.history && (
          <section aria-labelledby="history">
            <h2 id="history" className="live-subtitle">
              My History
            </h2>
            <p className="live-copy mt-5 whitespace-pre-line text-[13px] leading-[1.75]">
              {agent.history}
            </p>
          </section>
        )}

        {agent.video_youtube_id && (
          <section aria-label={`Video: ${agent.display_name}`} className="max-w-3xl">
            <div className="relative aspect-video overflow-hidden bg-[#111]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://i.ytimg.com/vi/${agent.video_youtube_id}/hqdefault.jpg`}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <VideoModal
                youtubeId={agent.video_youtube_id}
                title={`Watch: ${agent.display_name}`}
                className="absolute inset-0 flex items-center justify-center"
              >
                <PlayBadge />
              </VideoModal>
            </div>
          </section>
        )}

        {listings.length > 0 && (
          <section aria-label={`Listings by ${agent.display_name}`}>
            <SectionTitle title={`${first}'s listings`} accentWords={1} />
            <ResultsGrid rows={listings} />
            <div className="mt-6">
              <MlsAttribution lastUpdated={lastUpdated} />
            </div>
          </section>
        )}

        {agent.faq.length > 0 && (
          <section aria-labelledby="ask" className="grid gap-8 md:grid-cols-[1fr_2fr]">
            <h2
              id="ask"
              className="font-display text-[34px] font-bold uppercase leading-[1.1] text-navy"
            >
              Ask {first}
            </h2>
            <FAQAccordion
              items={agent.faq.map((f) => ({ question: f.q, answer: f.a }))}
              jsonLd={false}
            />
          </section>
        )}
      </div>

      <ConnectWithUs />

      <JsonLd data={personJsonLd({ name: agent.display_name, title: agent.title, path })} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "About", path: "/about" },
          { name: agent.display_name, path },
        ])}
      />
      {agent.faq.length > 0 && <JsonLd data={faqJsonLd(agent.faq)} />}
    </>
  );
}
