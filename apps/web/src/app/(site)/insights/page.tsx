import { Button } from "@vabrato/ui/web";
import { ConnectWithUs } from "@/components/live/ConnectWithUs";
import { LiveTitle } from "@/components/live/LiveTitle";
import { PageBanner } from "@/components/live/PageBanner";
import { mergePosts, type PostListItem } from "@/lib/live/posts";
import { listPosts } from "@/lib/public/content";
import { pageMetadata } from "@/lib/seo";

// Insights, in the design of the live Blog (www.vabrato.com/blog/): "Latest
// news & events", the newest post large, then posts with their picture
// alternating sides, "Recent posts" on the right, numbered pages. Posts from
// the console and the 46 archive posts from the old site, newest first.
// Market statistics inside posts stay behind `public_stats` (MLS-10).
export const revalidate = 900;

export const metadata = pageMetadata({
  title: "Latest news & events: Peninsula real estate | Vabrato",
  description: "Market updates, news and events from Vabrato Real Estate Services.",
  path: "/insights",
});

const PER_PAGE = 6;
const date = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "America/Los_Angeles",
      })
    : "";
const short = (s: string, n = 150) =>
  s.length > n ? `${s.slice(0, s.lastIndexOf(" ", n))}...` : s;

function Cover({ p, className }: { p: PostListItem; className: string }) {
  return p.cover ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.cover} alt="" loading="lazy" className={`${className} object-cover`} />
  ) : (
    <div aria-hidden="true" className={`${className} bg-[#f1f1f3]`} />
  );
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function InsightsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const all = mergePosts(await listPosts(60));
  const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  const items = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const [lead, ...rest] = page === 1 ? items : [undefined, ...items];
  const recent = all.slice(0, 4);

  return (
    <>
      <PageBanner title="Latest news & events" crumbs={[{ name: "Blog" }]} showTitle={false} />
      <div className="mx-auto max-w-[1140px] px-5 pb-20">
        <div className="text-center">
          <LiveTitle as="h1" title="Latest news & events" accentWords={1} line="right" />
        </div>
        {all.length === 0 ? (
          <p className="live-copy mt-10">Articles are coming soon.</p>
        ) : (
          <>
            {lead && (
              <article className="mt-12 grid items-center gap-8 md:grid-cols-[1fr_1fr]">
                <a href={`/insights/${lead.slug}`} tabIndex={-1} aria-hidden="true">
                  <Cover p={lead} className="aspect-[16/10] w-full" />
                </a>
                <div>
                  <h2 className="font-[Georgia,'Times_New_Roman',serif] text-[24px] leading-[1.3] text-[#181818] md:text-[28px]">
                    <a href={`/insights/${lead.slug}`} className="hover:text-navy">
                      {lead.title}
                    </a>
                  </h2>
                  <p className="mt-2 font-body text-[11px] text-[#666]">{date(lead.publishedAt)}</p>
                  <p className="live-copy mt-6 text-[13px] first-letter:float-left first-letter:mr-2 first-letter:font-[Georgia,serif] first-letter:text-[52px] first-letter:leading-[0.9] first-letter:text-[#181818]">
                    {short(lead.excerpt, 170)}
                  </p>
                  <div className="mt-8">
                    <Button href={`/insights/${lead.slug}`}>
                      Read more<span className="sr-only">: {lead.title}</span>
                    </Button>
                  </div>
                </div>
              </article>
            )}

            <div className="mt-16 grid gap-12 lg:grid-cols-[1fr_260px]">
              <ul className="space-y-14">
                {rest
                  .filter((p): p is PostListItem => Boolean(p))
                  .map((p, i) => (
                    <li key={p.slug}>
                      <article
                        className={`grid items-start gap-6 ${i % 2 === 1 ? "sm:grid-cols-[1fr_280px]" : "sm:grid-cols-[280px_1fr]"}`}
                      >
                        <a
                          href={`/insights/${p.slug}`}
                          tabIndex={-1}
                          aria-hidden="true"
                          className={i % 2 === 1 ? "sm:order-2" : ""}
                        >
                          <Cover p={p} className="aspect-square w-full" />
                        </a>
                        <div className={i % 2 === 1 ? "sm:order-1" : ""}>
                          <h2 className="font-[Georgia,'Times_New_Roman',serif] text-[18px] leading-[1.3] text-[#181818]">
                            <a href={`/insights/${p.slug}`} className="hover:text-navy">
                              {p.title}
                            </a>
                          </h2>
                          <p className="mt-2 font-body text-[10px] text-[#666]">
                            {date(p.publishedAt)}
                          </p>
                          <p className="live-copy mt-4 text-[12px] leading-[1.7]">
                            {short(p.excerpt)}
                          </p>
                          <div className="mt-6">
                            <Button href={`/insights/${p.slug}`} size="sm">
                              Read more<span className="sr-only">: {p.title}</span>
                            </Button>
                          </div>
                        </div>
                      </article>
                    </li>
                  ))}
              </ul>
              <aside aria-labelledby="recent-h">
                <h2
                  id="recent-h"
                  className="text-center font-display text-[26px] font-bold uppercase text-navy"
                >
                  Recent posts
                </h2>
                <ul className="mt-6 divide-y divide-[#e5e5e5]">
                  {recent.map((p) => (
                    <li key={p.slug} className="flex gap-4 py-3">
                      <Cover p={p} className="h-[72px] w-[72px] shrink-0" />
                      <div>
                        <a
                          href={`/insights/${p.slug}`}
                          className="font-[Georgia,'Times_New_Roman',serif] text-[14px] leading-[1.25] text-[#181818] hover:text-navy"
                        >
                          {p.title}
                        </a>
                        <p className="mt-1 font-body text-[10px] text-[#666]">
                          {date(p.publishedAt)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </aside>
            </div>

            {pages > 1 && (
              <nav aria-label="Pages" className="mt-16 border-y border-[#e5e5e5] py-4">
                <ul className="flex flex-wrap items-center justify-center gap-5 font-body text-[13px] text-[#282828]">
                  {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                    <li key={n}>
                      {n === page ? (
                        <span aria-current="page" className="font-bold text-navy">
                          {n}
                        </span>
                      ) : (
                        <a
                          href={n === 1 ? "/insights" : `/insights?page=${n}`}
                          className="hover:text-navy hover:underline"
                        >
                          <span className="sr-only">Page </span>
                          {n}
                        </a>
                      )}
                    </li>
                  ))}
                  {page < pages && (
                    <li>
                      <a
                        href={`/insights?page=${page + 1}`}
                        className="hover:text-navy hover:underline"
                      >
                        Next
                      </a>
                    </li>
                  )}
                </ul>
              </nav>
            )}
          </>
        )}
      </div>
      <ConnectWithUs title={["Subscribe to", "our blogs & newsletters"]} />
    </>
  );
}
