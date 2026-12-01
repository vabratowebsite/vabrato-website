import Link from "next/link";
import { Fragment } from "react";
import { LIVE_IMAGES } from "@/lib/live/media";

// "Latest news & events" (live home page): a dark photo tile on the left and
// three posts on the right, each as a text cell beside its picture, the two
// alternating sides row by row.

export interface NewsItem {
  title: string;
  excerpt: string;
  href: string;
  cover?: string | null;
}

const btn = (dark = false) =>
  `group relative inline-flex min-h-[60px] min-w-[150px] items-center justify-center border px-6 font-body text-[13px] uppercase tracking-[0.1em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 md:min-h-[70px] md:min-w-[180px] ${
    dark
      ? "border-white/60 text-white hover:bg-white hover:text-navy focus-visible:outline-white"
      : "border-[#a7a7a7]/60 text-[#282828] hover:bg-navy hover:text-white focus-visible:outline-navy"
  }`;
const bar = (dark = false) =>
  `absolute bottom-0 left-1/2 h-[2px] w-[62%] -translate-x-1/2 ${dark ? "bg-white group-hover:bg-navy" : "bg-[#282828] group-hover:bg-white"}`;

function TextCell({ p }: { p: NewsItem }) {
  return (
    <article className="flex min-h-[290px] flex-col justify-center bg-white px-6 py-8 lg:px-[18px]">
      <h3 className="font-[Georgia,'Times_New_Roman',serif] text-[19px] leading-[1.55] text-[#282828] md:text-[20px]">
        <a href={p.href} className="hover:text-navy hover:underline">
          {p.title}
        </a>
      </h3>
      <p className="live-copy mt-4 text-[13px] leading-[1.6]">
        {p.excerpt.length > 110
          ? `${p.excerpt.slice(0, p.excerpt.lastIndexOf(" ", 110))}...`
          : p.excerpt}
      </p>
      <div className="mt-6">
        <a href={p.href} className={btn()}>
          Read more<span className="sr-only">: {p.title}</span>
          <span aria-hidden="true" className={bar()} />
        </a>
      </div>
    </article>
  );
}

function ImageCell({ p }: { p: NewsItem }) {
  return p.cover ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.cover} alt="" loading="lazy" className="h-full min-h-[290px] w-full object-cover" />
  ) : (
    <div
      aria-hidden="true"
      className="flex h-full min-h-[290px] items-center justify-center bg-[#f1f1f3]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LIVE_IMAGES.logo} alt="" className="w-[120px] opacity-60" />
    </div>
  );
}

export function LatestNews({
  posts,
  subtitle,
  body,
}: {
  posts: NewsItem[];
  subtitle: string;
  body: string;
}) {
  if (posts.length === 0) return null;
  const three = posts.slice(0, 3);
  return (
    <section aria-labelledby="news-h" className="grid lg:grid-cols-[44.3%_1fr]">
      <div
        className="relative flex min-h-[520px] items-center bg-[#0f1530] bg-cover bg-center"
        style={{ backgroundImage: `url("${LIVE_IMAGES.newsBg}")` }}
      >
        <div aria-hidden="true" className="absolute inset-0 bg-[#0b0f2e]/75" />
        <div className="relative px-6 py-16 md:px-[150px] lg:pl-[150px] lg:pr-12">
          <span
            aria-hidden="true"
            className="absolute left-0 top-[100px] hidden h-px w-[130px] bg-white/50 lg:block"
          />
          <h2
            id="news-h"
            className="font-display text-[34px] font-bold uppercase leading-[1.1] tracking-[0.02em] text-white md:text-[46px] lg:text-[55px]"
          >
            Latest
            <br />
            News &amp; Events
          </h2>
          <p className="live-subtitle mt-6 !text-white">{subtitle}</p>
          <p className="mt-5 font-body text-[14px] font-light leading-6 tracking-[0.02em] text-white/90">
            {body}
          </p>
          <div className="mt-8">
            <Link href="/insights" className={btn(true)}>
              Read more<span className="sr-only">: all news and events</span>
              <span aria-hidden="true" className={bar(true)} />
            </Link>
          </div>
        </div>
      </div>
      <div className="grid sm:grid-cols-2">
        {three.map((p, r) => (
          <Fragment key={p.href}>
            {r % 2 === 0 ? (
              <>
                <TextCell p={p} />
                <ImageCell p={p} />
              </>
            ) : (
              <>
                <ImageCell p={p} />
                <TextCell p={p} />
              </>
            )}
          </Fragment>
        ))}
      </div>
    </section>
  );
}
