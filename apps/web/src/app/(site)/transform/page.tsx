import { BeforeAfterSlider, Button } from "@vabrato/ui/web";
import { LeadForm } from "@/components/forms/LeadForm";
import { SelectField, TextArea, TextField } from "@/components/forms/fields";
import { SocialIcon } from "@/components/live/SocialIcon";
import { media } from "@/lib/live/media";
import { LIVE_SOCIAL } from "@/lib/live/site";
import { CSLB_LICENSE } from "@/lib/org";
import { pageMetadata } from "@/lib/seo";

// "We can transform your home" (live: www.vabrato.com/we-can-transform-your-home/):
// Before & After, the GC copy, then every before/after pair from the live
// page. New: the CSLB license line (review item 3) and the estimate form.
export const metadata = pageMetadata({
  title: "We can transform your home: before & after | Vabrato",
  description:
    "Vabrato are licensed, bonded and insured general contractors and designers with our own crew, upgrading homes before they sell.",
  path: "/transform",
});

// [before, after] pairs, in the live page's order.
const PAIRS: [string, string, string][] = [
  [
    "Seminole Way dining room",
    "2022/08/Seminole-Dining-Room-Before.jpg",
    "2022/08/Seminole-Dining-Room-After.jpg",
  ],
  [
    "Seminole Way kitchen",
    "2024/03/Seminole-Kitchen-Before.jpg",
    "2024/03/Seminole-Kitchen-After.jpg",
  ],
  [
    "Seminole Way primary bedroom",
    "2024/03/Seminole-Primary-Bedroom-Before.jpg",
    "2024/03/Seminole-Primary-Bedroom-After.jpg",
  ],
  ["Bowfin bedroom", "2024/03/Bowfin-Bedroom-Before.jpg", "2024/03/Bowfin-Bedroom-After.jpg"],
  [
    "Seminole Way living room",
    "2024/03/Seminole-Living-Room-Before.jpg",
    "2024/03/Seminole-Living-Room-After.jpg",
  ],
  [
    "Seminole Way living room, second view",
    "2024/03/Extra-Seminole-Living-Room-Before.jpg",
    "2024/03/Extra-Seminole-Living-Room-After.jpg",
  ],
  ["Project 7", "2022/08/1M1A2270b.jpg", "2022/08/1M1A2270.jpg"],
  ["Project 8", "2022/08/1M1A2282b.jpg", "2022/08/1M1A2282.jpg"],
  ["Project 9", "2022/08/15-ELK4572-b2.jpg", "2022/08/15-ELK4572.jpg"],
  ["Project 10", "2022/08/1M1A2318b.jpg", "2022/08/1M1A2318.jpg"],
  ["Project 11", "2022/08/1M1A2231b.jpg", "2022/08/1M1A2231.jpg"],
  ["Project 12", "2022/08/10-b.jpg", "2022/08/10.jpg"],
  ["Project 13", "2022/08/1M1A2665b.jpg", "2022/08/1M1A2665.jpg"],
  ["Project 14", "2022/08/9b.jpg", "2022/08/9.jpg"],
];

export default function TransformPage() {
  return (
    <>
      <header className="mx-auto max-w-[1140px] px-5 pt-16 text-center">
        <h1 className="font-display text-[34px] font-bold uppercase leading-[1.1] tracking-[0.02em] text-[#181818] md:text-[48px]">
          Before &amp; After
        </h1>
        <p className="live-copy mt-3">Some of our properties before and after images.</p>
        <div className="mt-6">
          <a
            href="https://www.youtube.com/playlist?list=PLsRWE7Kw28nfaXBJpIOP3eDZ6ewN6WlCZ"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center bg-black px-7 font-body text-[13px] text-white hover:bg-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
          >
            See Videos<span className="sr-only"> (YouTube, opens in a new tab)</span>
          </a>
        </div>
        <ul className="mt-8 flex justify-center gap-6">
          {LIVE_SOCIAL.map((s) => (
            <li key={s.network}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-1 text-[#181818] hover:text-navy"
              >
                <SocialIcon network={s.network} size={15} />
                <span className="sr-only">{s.label} (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="live-copy mx-auto mt-10 max-w-[1100px] text-[13px] leading-[1.7]">
          We are not only a premier boutique real estate company that has been around since 2007,
          but are also <strong>General Contractors</strong> [licensed, bonded and insured] and{" "}
          <strong>Designers</strong> with our own crew and a long history of upgrading properties
          for sale. Our services include financing most of the upgrades we perform for clients. We
          assist our Sellers obtain the highest net proceeds from selling their home.
        </p>
        <p className="mt-3 font-body text-[12px] tracking-[0.04em] text-[#444]">
          Licensed general contractor: CSLB License #{CSLB_LICENSE.number}
          {CSLB_LICENSE.placeholder ? " (pending confirmation)" : ` (${CSLB_LICENSE.holder})`}
        </p>
      </header>

      <section aria-label="Before and after projects" className="mt-12">
        <ul>
          {PAIRS.map(([title, before, after]) => (
            <li
              key={before}
              className="bg-[#f5f5f5] py-10 lg:py-[50px] [&:nth-child(even)]:bg-white"
            >
              <div className="mx-auto max-w-[1400px] px-5">
                <BeforeAfterSlider
                  label={`${title}: before and after`}
                  aspectClassName="aspect-[3/2]"
                  showLabels={false}
                  handle="light"
                  before={
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={media(`wp-content/uploads/${before}`)}
                      alt={`${title}, before`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  }
                  after={
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={media(`wp-content/uploads/${after}`)}
                      alt={`${title}, after`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="estimate-heading"
        className="mx-auto grid max-w-[1140px] gap-10 px-5 py-20 md:grid-cols-[1fr_1.3fr]"
      >
        <div>
          <h2
            id="estimate-heading"
            className="font-display text-[34px] font-bold uppercase leading-[1.1] text-navy md:text-[42px]"
          >
            Estimate my <span className="text-[#282828]">pre-sale project</span>
          </h2>
          <p className="live-copy mt-5">
            Tell us about the home and what you&apos;d like to change. A project manager will follow
            up to schedule a walkthrough.
          </p>
          <div className="mt-8">
            <Button href="/home-valuation">Home valuation</Button>
          </div>
        </div>
        <LeadForm
          kind="transform"
          submitLabel="Request an estimate"
          successMessage="Thanks. A project manager will contact you to schedule a walkthrough."
        >
          <TextField label="Property address" name="address" autoComplete="street-address" />
          <SelectField label="Project type" name="projectType" defaultValue="refresh">
            <option value="refresh">Paint, floors and refresh</option>
            <option value="kitchen">Kitchen</option>
            <option value="bath">Bathrooms</option>
            <option value="exterior">Exterior and landscaping</option>
            <option value="other">Something else</option>
          </SelectField>
          <SelectField label="Budget" name="budget" defaultValue="unsure">
            <option value="unsure">Not sure yet</option>
            <option value="under-25k">Under $25K</option>
            <option value="25-75k">$25K to $75K</option>
            <option value="75k+">Over $75K</option>
          </SelectField>
          <TextArea label="Project details" name="message" />
        </LeadForm>
      </section>
    </>
  );
}
