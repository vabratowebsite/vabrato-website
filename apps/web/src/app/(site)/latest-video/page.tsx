import { LiveContainer, PageBanner } from "@/components/live/PageBanner";
import { VideoTiles } from "@/components/live/VideoTiles";
import { publishedVideos } from "@/lib/public/content";
import { pageMetadata } from "@/lib/seo";

// Live page www.vabrato.com/latest-video/ (same path): the videos the
// console publishes, newest first in its order.
export const revalidate = 900;

export const metadata = pageMetadata({
  title: "Latest videos | Vabrato Real Estate Services",
  description:
    "Property tours, design-to-sell projects and more from Vabrato Real Estate Services.",
  path: "/latest-video",
});

export default async function Page() {
  const videos = await publishedVideos(60);
  return (
    <>
      <PageBanner title="Latest videos" crumbs={[{ name: "Latest Videos" }]} />
      <LiveContainer>
        {videos.length === 0 ? (
          <p className="live-copy">Videos are coming soon.</p>
        ) : (
          <VideoTiles
            columns={3}
            items={videos.map((v) => ({ youtubeId: v.youtube_id, title: v.title }))}
          />
        )}
        <p className="live-copy mt-12">
          More on{" "}
          <a
            href="https://www.youtube.com/channel/UCK5b9EEXChGFvuo-0XdaLsg"
            target="_blank"
            rel="noopener noreferrer"
            className="text-navy underline"
          >
            Vabrato&apos;s YouTube channel<span className="sr-only"> (opens in a new tab)</span>
          </a>
          .
        </p>
      </LiveContainer>
    </>
  );
}
