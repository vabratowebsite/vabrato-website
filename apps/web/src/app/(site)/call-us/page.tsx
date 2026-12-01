import { PhoneGlyph } from "@/components/live/icons";
import { ORG } from "@/lib/org";
import { pageMetadata } from "@/lib/seo";

// Live page www.vabrato.com/call-us/ (same path): the "Talk to Vabrato"
// call block used as an ad landing page.
export const metadata = pageMetadata({
  title: "Call Vabrato Real Estate Services",
  description:
    "Ready when you are: talk to Vabrato about buying, selling, financing and pre-sale home upgrades in San Mateo and Santa Clara Counties.",
  path: "/call-us",
});

const COPY = [
  "We provide clients in San Mateo and Santa Clara Counties quality and flexible professional real estate assistance. This includes traditional services like buying or selling a home plus free financing and help with home upgrades prior to selling so we can maximize a home’s value for our clients.",
  "Additionally, we take pride in our extensive San Mateo County real estate market knowledge and professional marketing strategies. These skills make Vabrato very successful with assisting clients in their real estate endeavors resulting in a high rate of client satisfaction – well over 95% of our business comes from referrals.",
];

export default function Page() {
  const phone = ORG.phones[0];
  return (
    <section className="bg-[#16325c] px-5 py-[clamp(48px,8vw,86px)] text-center">
      <div className="mx-auto max-w-[660px]">
        <p className="mb-6 font-body text-[11px] uppercase tracking-[5px] text-[#c4a052]">
          Ready When You Are
        </p>
        <h1 className="font-[Georgia,'Times_New_Roman',serif] text-[clamp(21px,4.4vw,36px)] uppercase leading-[1.35] tracking-[4px] text-white">
          Talk to Vabrato
        </h1>
        <div aria-hidden="true" className="mx-auto my-[26px] h-[2px] w-[54px] bg-[#c4a052]" />
        {COPY.map((p) => (
          <p
            key={p.slice(0, 20)}
            className="mx-auto mb-[38px] max-w-[34em] font-body text-[clamp(15px,2.2vw,17px)] font-light leading-[1.75] text-[#b9c4d4]"
          >
            {p}
          </p>
        ))}
        <a
          href={`tel:+1${phone.number.replace(/[^\d]/g, "")}`}
          className="inline-flex max-w-full items-center gap-3 bg-[#c4a052] px-11 py-[22px] font-body text-[clamp(13px,2.2vw,15px)] font-black uppercase tracking-[3px] text-[#0e2244] hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <PhoneGlyph size={18} />
          Call {phone.number}
        </a>
      </div>
    </section>
  );
}
