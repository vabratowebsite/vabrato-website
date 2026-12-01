import Link from "next/link";
import type { ReactNode } from "react";
import { TwoTone } from "@vabrato/ui/web";
import { LIVE_IMAGES } from "@/lib/live/media";

// Inner-page top of www.vabrato.com: a photo strip with a navy breadcrumb
// bar along its bottom edge, then the page title in large navy caps.

export interface Crumb {
  name: string;
  href?: string;
}

export function PageBanner({
  title,
  crumbs,
  image = LIVE_IMAGES.innerBanner,
  accentWords,
  center = false,
  size = "sm",
  showTitle = true,
  titleAs: H = "h1",
  children,
}: {
  title: string;
  /** Trail after "Home"; the last item is the current page. */
  crumbs?: Crumb[];
  image?: string;
  accentWords?: number;
  center?: boolean;
  /** Strip height: sm = inner pages (130px), md = agent pages, lg = About. */
  size?: "sm" | "md" | "lg";
  /** false: banner and breadcrumb only (the page sets its own heading). */
  showTitle?: boolean;
  titleAs?: "h1" | "h2" | "div";
  children?: ReactNode;
}) {
  const trail = crumbs ?? [{ name: title }];
  return (
    <>
      <div
        className={`relative bg-[#1b1b1b] bg-cover bg-center ${size === "lg" ? "h-[150px] md:h-[212px]" : size === "md" ? "h-[130px] md:h-[175px]" : "h-[100px] md:h-[130px]"}`}
        style={{ backgroundImage: `url("${image}")` }}
      >
        <nav aria-label="Breadcrumb" className="absolute inset-x-0 bottom-0 bg-[#121d57]/95">
          <ol className="mx-auto flex max-w-[1140px] flex-wrap items-center px-5 py-[9px] font-body text-[11px] font-medium uppercase tracking-[0.04em] text-white">
            <li>
              <Link href="/" className="hover:underline">
                Home
              </Link>
            </li>
            {trail.map((c, i) => (
              <li key={`${c.name}-${i}`} className="flex items-center">
                <span aria-hidden="true" className="mx-1">
                  ›
                </span>
                {c.href && i < trail.length - 1 ? (
                  <a href={c.href} className="hover:underline">
                    {c.name}
                  </a>
                ) : (
                  <span aria-current="page" className="font-bold">
                    {c.name}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      </div>
      {showTitle && (
        <div
          className={`mx-auto max-w-[1140px] px-5 pt-10 lg:pt-12 ${center ? "text-center" : ""}`}
        >
          <H className="font-display text-[34px] font-bold uppercase leading-[1.1] tracking-[0.02em] text-navy md:text-[48px] lg:text-[55px]">
            <TwoTone title={title} accentWords={accentWords} />
          </H>
          {children}
        </div>
      )}
      {!showTitle && <div className="h-10 lg:h-[54px]" />}
    </>
  );
}

/** Page body column used under a PageBanner (live inner pages are 1140px wide). */
export function LiveContainer({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto max-w-[1140px] px-5 pb-16 pt-8 lg:pb-24 ${className}`}>{children}</div>
  );
}
