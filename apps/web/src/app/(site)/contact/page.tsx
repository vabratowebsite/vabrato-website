import { LeadForm } from "@/components/forms/LeadForm";
import { SelectField, TextArea, TextField } from "@/components/forms/fields";
import { MailGlyph, PhoneGlyph, PinGlyph } from "@/components/live/icons";
import { LiveContainer, PageBanner } from "@/components/live/PageBanner";
import { SocialIcon } from "@/components/live/SocialIcon";
import { media } from "@/lib/live/media";
import { LIVE_SOCIAL } from "@/lib/live/site";
import { ORG, ORG_ADDRESS_LINE } from "@/lib/org";
import { listAgents } from "@/lib/public/content";
import { pageMetadata } from "@/lib/seo";

// Contact (live: www.vabrato.com/contact-us/): Vabrato, Inc. phones, emails
// and address with social links, the boxed "Send us a message" form, and
// the photo of Mark and Viv on the right. ?agent= and ?topic= still preset
// the form (Book a call, agent pages).
export const metadata = pageMetadata({
  title: "Contact Vabrato Real Estate Services",
  description: "Call, email or send a message to Vabrato Real Estate Services in San Carlos, CA.",
  path: "/contact",
});

const TOPICS = [
  ["buying", "Buying a home"],
  ["selling", "Selling a home"],
  ["home-value", "Home value"],
  ["transform", "Pre-sale renovation"],
  ["relocate", "Relocating"],
  ["call", "Book a call"],
  ["other", "Something else"],
] as const;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const tel = (n: string) => `tel:+1${n.replace(/[^\d]/g, "")}`;

export default async function ContactPage({ searchParams }: Props) {
  const sp = await searchParams;
  const agents = await listAgents();
  const agent = agents.find((a) => a.slug === sp.agent);
  const topic = TOPICS.some(([v]) => v === sp.topic) ? String(sp.topic) : "buying";
  return (
    <>
      <PageBanner title="Contact us" crumbs={[{ name: "Contact Us" }]} />
      <LiveContainer>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-6">
          <div>
            <h2 className="font-body text-[28px] font-bold uppercase tracking-[0.03em] text-gold-ink">
              Vabrato, Inc.
            </h2>
            <ul className="mt-6 space-y-3 font-body text-[13px] tracking-[0.02em] text-[#282828]">
              {ORG.phones.map((p) => (
                <li key={p.number}>
                  <a href={tel(p.number)} className="flex items-center gap-3 hover:text-navy">
                    <PhoneGlyph size={14} className="text-[#c9a23c]" />
                    <span className="sr-only">{p.label}: </span>
                    {p.number}
                  </a>
                </li>
              ))}
              {ORG.emails.map((e) => (
                <li key={e}>
                  <a href={`mailto:${e}`} className="flex items-center gap-3 hover:text-navy">
                    <MailGlyph size={14} className="text-[#c9a23c]" />
                    {e}
                  </a>
                </li>
              ))}
              <li className="flex items-center gap-3">
                <PinGlyph size={14} className="text-[#c9a23c]" />
                <address className="not-italic">{ORG_ADDRESS_LINE}</address>
              </li>
            </ul>
            <ul className="mt-7 flex gap-6 pl-3">
              {LIVE_SOCIAL.map((s) => (
                <li key={s.network}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-1 text-[#181818] hover:text-navy"
                  >
                    <SocialIcon network={s.network} size={17} />
                    <span className="sr-only">{s.label} (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>

            <section
              aria-labelledby="contact-form"
              className="mt-8 border border-[#dcdcdc] px-6 py-8 md:px-[30px] md:py-10"
            >
              <h2
                id="contact-form"
                className="text-center font-body text-[24px] font-semibold uppercase tracking-[0.03em] text-navy md:text-[28px]"
              >
                {agent ? `Send ${agent.display_name.split(" ")[0]} a message` : "Send us a message"}
              </h2>
              <p className="live-copy mt-2 text-center text-[13px]">
                Got any questions? Get in touch
              </p>
              <div className="mt-6">
                <LeadForm kind="contact" contactFields={false} submitLabel="Submit">
                  {agent && <input type="hidden" name="agent" value={agent.slug} />}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Full name" name="name" autoComplete="name" />
                    <TextField
                      label="Email (required)"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                    />
                  </div>
                  <TextField label="Phone" name="phone" type="tel" autoComplete="tel" />
                  <SelectField label="I'm interested in" name="topic" defaultValue={topic}>
                    {TOPICS.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </SelectField>
                  <TextArea label="Message" name="message" />
                </LeadForm>
              </div>
            </section>
          </div>
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={media("wp-content/uploads/2021/04/ip-agent-photo.jpg")}
              alt="Viv Kelvin and Mark Martinho"
              width={555}
              height={370}
              className="h-auto w-full"
            />
          </div>
        </div>
      </LiveContainer>
    </>
  );
}
