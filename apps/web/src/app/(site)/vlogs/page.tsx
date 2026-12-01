import { LiveContainer, PageBanner } from "@/components/live/PageBanner";
import { VideoTiles } from "@/components/live/VideoTiles";
import { VLOGS } from "@/lib/live/vlogs";
import { pageMetadata } from "@/lib/seo";

// Live page www.vabrato.com/vlogs/ (same path).
export const metadata = pageMetadata({
  title: "VLOGS | Vabrato Real Estate Services",
  description:
    "Market updates and conversations with local experts from Vabrato Real Estate Services.",
  path: "/vlogs",
});

export default function Page() {
  return (
    <>
      <PageBanner title="Vlogs" crumbs={[{ name: "VLOGS" }]} />
      <LiveContainer>
        <VideoTiles columns={3} items={VLOGS} />
      </LiveContainer>
    </>
  );
}
