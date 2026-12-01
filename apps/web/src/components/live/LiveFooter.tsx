import Link from "next/link";
import { EqualHousingIcon } from "@vabrato/ui/web";
import { LIVE_IMAGES } from "@/lib/live/media";
import { LIVE_FOOTER_NAV, LIVE_LEGAL_NAV } from "@/lib/live/site";
import { BROKER_DISCLOSURE, ORG, ORG_ADDRESS_LINE } from "@/lib/org";
import { FooterNewsletter } from "./FooterNewsletter";
import { IdCardGlyph, PhoneGlyph, PinGlyph } from "./icons";

// The www.vabrato.com footer: logo, phones / address / DRE row with gold
// icons, newsletter, serif caps menu, then the broker disclosure and Equal
// Housing line the new site needs on every page (review item 2). Pages that
// show MLS data add <MlsAttribution> themselves (MLS-1).

const tel = (n: string) => `tel:+1${n.replace(/[^\d]/g, "")}`;
const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

export function LiveFooter() {
  return (
    <footer className="bg-white pb-16 pt-20 lg:pb-20 lg:pt-[120px]">
      <div className="mx-auto max-w-[1140px] px-5">
        <Link href="/" className={`mx-auto block w-[232px] max-w-[60%] ${focus}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={LIVE_IMAGES.logo}
            alt="Vabrato Real Estate Services"
            width={496}
            height={313}
            loading="lazy"
            className="h-auto w-full"
          />
        </Link>

        <ul className="mt-12 flex flex-col items-center gap-4 font-body text-[16px] tracking-[0.1em] text-[#666] md:flex-row md:flex-wrap md:justify-center md:gap-x-12">
          {ORG.phones.map((p) => (
            <li key={p.number} className="flex items-center gap-3">
              <PhoneGlyph size={16} className="text-[#d29a3a]" />
              <span className="sr-only">{p.label}: </span>
              <a href={tel(p.number)} className={`hover:text-navy ${focus}`}>
                {p.number}
              </a>
            </li>
          ))}
          <li className="flex items-center gap-3 text-[#282828]">
            <PinGlyph size={16} className="text-[#d29a3a]" />
            <address className="not-italic">{ORG_ADDRESS_LINE}</address>
          </li>
          <li className="flex items-center gap-3 text-[#282828]">
            <IdCardGlyph size={18} className="text-[#d29a3a]" />
            <span>DRE#: {ORG.corporateDre}</span>
          </li>
        </ul>

        <div className="mt-12">
          <FooterNewsletter />
        </div>

        <nav aria-label="Footer" className="mt-14 border-y border-[#e1e1e1] py-6">
          <ul className="flex flex-wrap items-center justify-center gap-y-3">
            {LIVE_FOOTER_NAV.map((n, i) => (
              <li key={n.href} className="flex items-center">
                {i > 0 && (
                  <span
                    aria-hidden="true"
                    className="mx-5 h-[4px] w-[4px] rounded-full bg-[#c9c9c9] md:mx-7"
                  />
                )}
                <a
                  href={n.href}
                  className={`font-display text-[14px] uppercase tracking-[0.1em] text-[#181818] hover:text-navy ${focus}`}
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-8 space-y-4 text-center font-body text-[11px] leading-[1.6] tracking-[0.03em] text-[#666]">
          <p>{BROKER_DISCLOSURE}</p>
          <p>
            Copyright © {new Date().getFullYear()}. {ORG.name.toUpperCase()}. All rights reserved.{" "}
            {LIVE_LEGAL_NAV.map((n, i) => (
              <span key={n.href}>
                {i > 0 && " · "}
                <a href={n.href} className={`hover:text-navy hover:underline ${focus}`}>
                  {n.label}
                </a>
              </span>
            ))}
          </p>
          <p className="flex items-center justify-center gap-2 text-[#282828]">
            <EqualHousingIcon size={26} />
            <span>Equal Housing Opportunity</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
