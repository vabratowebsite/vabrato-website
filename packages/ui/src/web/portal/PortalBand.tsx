import type { ReactNode } from "react";
import { BrandFan } from "../site/BrandFan";

/**
 * A portal home's header (redesign stage 3): the navy band with the fan, a
 * gold eyebrow, the page heading and whatever sits under it (the buyer's
 * numbers). It replaces the plain page title (AppShell `header`), so it
 * carries the page's heading.
 */
export function PortalBand({
  eyebrow,
  title,
  headingLevel: H = "h1",
  children,
}: {
  eyebrow: string;
  title: string;
  headingLevel?: "h1" | "h2";
  children?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden bg-navy text-white">
      <BrandFan className="pointer-events-none absolute -bottom-2 -right-24 w-80 opacity-15 md:right-0 md:w-96" />
      <div className="relative mx-auto w-full max-w-site space-y-3 px-4 py-6 md:space-y-4 md:px-9 md:py-9">
        <p className="font-body text-label font-medium uppercase tracking-wide text-gold">{eyebrow}</p>
        <H className="font-display text-display-sm font-normal uppercase md:text-display-md">{title}</H>
        {children}
      </div>
    </div>
  );
}
