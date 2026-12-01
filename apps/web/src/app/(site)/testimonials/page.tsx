import { PageBanner, LiveContainer } from "@/components/live/PageBanner";
import { TestimonialCard } from "@/components/live/TestimonialCard";
import { PlayBadge, VideoModal } from "@/components/live/VideoModal";
import { VIDEO_TESTIMONIALS } from "@/lib/live/testimonial-videos";
import { publishedTestimonials } from "@/lib/public/content";
import { pageMetadata } from "@/lib/seo";

// Client testimonials (live: www.vabrato.com/testimonials/): the first one
// large, then two columns where quote cards alternate with the video
// testimonials. No Review / AggregateRating markup for our own reviews
// (review item 15); the stars are decoration only.
export const revalidate = 900;

export const metadata = pageMetadata({
  title: "Client testimonials | Vabrato Real Estate Services",
  description: "What buyers and sellers say about working with Vabrato Real Estate Services.",
  path: "/testimonials",
});

type Cell =
  | { kind: "quote"; quote: string; name: string }
  | { kind: "video"; youtubeId: string; name: string; thumb: string };

export default async function TestimonialsPage() {
  const items = await publishedTestimonials(200);
  const [first, ...rest] = items;
  // Live pattern: video, quote / quote, video / video, quote ...
  const cells: Cell[] = [];
  let v = 0;
  rest.forEach((t) => {
    const row = Math.floor(cells.length / 2);
    const videoFirst = row % 2 === 0;
    const vid = VIDEO_TESTIMONIALS[v];
    if (vid && cells.length % 2 === (videoFirst ? 0 : 1)) {
      cells.push({ kind: "video", ...vid });
      v += 1;
    }
    cells.push({ kind: "quote", quote: t.quote, name: t.author_display });
  });
  return (
    <>
      <PageBanner title="What our clients say" crumbs={[{ name: "Testimonials" }]} />
      <LiveContainer>
        {items.length === 0 ? (
          <p className="live-copy">Client testimonials are coming soon.</p>
        ) : (
          <>
            {first && <TestimonialCard quote={first.quote} name={first.author_display} featured />}
            <ul className="mt-6 grid gap-6 md:grid-cols-2">
              {cells.map((c) =>
                c.kind === "quote" ? (
                  <li key={`${c.name}-${c.quote.slice(0, 24)}`}>
                    <TestimonialCard quote={c.quote} name={c.name} />
                  </li>
                ) : (
                  <li key={c.youtubeId} className="border border-[#e1e1e1] bg-white p-3">
                    <div className="relative aspect-[555/448] overflow-hidden bg-[#111]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={c.thumb}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <VideoModal
                        youtubeId={c.youtubeId}
                        title={`Video testimonial: ${c.name}`}
                        className="absolute inset-0 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
                      >
                        <PlayBadge size={70} />
                      </VideoModal>
                    </div>
                  </li>
                ),
              )}
            </ul>
          </>
        )}
      </LiveContainer>
    </>
  );
}
