import { PlayBadge, VideoModal } from "./VideoModal";

/** Grid of YouTube videos with titles (live About, Latest Videos and VLOG pages). */
export function VideoTiles({
  items,
  columns = 4,
}: {
  items: { youtubeId: string; title: string }[];
  columns?: 3 | 4;
}) {
  if (items.length === 0) return null;
  return (
    <ul
      className={`grid gap-x-6 gap-y-10 sm:grid-cols-2 ${columns === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
    >
      {items.map((v) => (
        <li key={v.youtubeId}>
          <div className="relative aspect-video overflow-hidden bg-[#111]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <VideoModal
              youtubeId={v.youtubeId}
              title={v.title}
              className="absolute inset-0 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
            >
              <PlayBadge size={56} />
            </VideoModal>
          </div>
          <p className="mt-3 font-body text-[13px] leading-snug text-[#282828]">{v.title}</p>
        </li>
      ))}
    </ul>
  );
}
