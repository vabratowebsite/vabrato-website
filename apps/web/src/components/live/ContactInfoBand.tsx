import { ORG, ORG_ADDRESS_LINE } from "@/lib/org";
import { IdCardGlyph, PhoneGlyph, PinGlyph } from "./icons";

const tel = (n: string) => `tel:+1${n.replace(/[^\d]/g, "")}`;

/** "Contact info" navy band (live About page). */
export function ContactInfoBand() {
  return (
    <section aria-labelledby="contact-info-h" className="mx-auto max-w-[1140px] px-5 py-16">
      <div className="grid items-center gap-6 bg-navy px-8 py-10 text-white md:grid-cols-[1fr_1.4fr] md:px-[60px] md:py-12">
        <h2
          id="contact-info-h"
          className="font-display text-[30px] font-bold uppercase tracking-[0.02em] md:text-[40px]"
        >
          Contact info
        </h2>
        <ul className="space-y-3 font-body text-[15px] tracking-[0.05em]">
          <li className="flex items-center gap-3">
            <PinGlyph size={16} className="text-gold" />
            <address className="not-italic">{ORG_ADDRESS_LINE}</address>
          </li>
          <li className="flex flex-wrap gap-x-10 gap-y-3">
            {ORG.phones.map((p) => (
              <a
                key={p.number}
                href={tel(p.number)}
                className="flex items-center gap-3 hover:text-gold"
              >
                <PhoneGlyph size={15} className="text-gold" />
                <span className="sr-only">{p.label}: </span>
                {p.number}
              </a>
            ))}
          </li>
          <li className="flex items-center gap-3">
            <IdCardGlyph size={17} className="text-gold" />
            DRE#: {ORG.corporateDre}
          </li>
        </ul>
      </div>
    </section>
  );
}
