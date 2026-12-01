"use client";

import { useId, useState } from "react";
import { Button } from "@vabrato/ui/web";
import { CaretLeft, CaretRight } from "./icons";
import { PlayBadge, VideoModal } from "./VideoModal";

// "Latest videos" (live home page): large thumbnail with a play button and
// square arrows on its corner; title, VabratoTainment and copy on the right.

export interface LiveVideo {
  youtubeId: string;
  title: string;
}

const arrow =
  "flex h-[52px] w-[52px] items-center justify-center border border-[#a7a7a7]/60 bg-white text-[#282828] hover:bg-navy hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy md:h-[70px] md:w-[70px]";

export function LatestVideos({
  items,
  subtitle,
  body,
}: {
  items: LiveVideo[];
  subtitle: string;
  body: string;
}) {
  const [i, setI] = useState(0);
  const id = useId();
  if (items.length === 0) return null;
  const v = items[i]!;
  const go = (d: number) => setI((x) => (x + d + items.length) % items.length);
  return (
    <section aria-labelledby={`${id}-h`} className="py-16 lg:py-24">
      <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-5 lg:grid-cols-[804px_1fr] lg:gap-0 lg:pl-5 lg:pr-0">
        <div className="relative lg:pr-[25px]">
          <div aria-live="polite" className="relative aspect-[779/492] overflow-hidden bg-[#111]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://i.ytimg.com/vi/${v.youtubeId}/maxresdefault.jpg`}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <VideoModal
              youtubeId={v.youtubeId}
              title={v.title}
              className="absolute inset-0 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
            >
              <PlayBadge size={90} />
            </VideoModal>
            <p className="sr-only">
              Video {i + 1} of {items.length}: {v.title}
            </p>
          </div>
          <div className="absolute bottom-[-26px] right-[10px] flex gap-[6px] md:bottom-[-35px] lg:right-[45px]">
            <button type="button" onClick={() => go(-1)} className={arrow}>
              <CaretLeft />
              <span className="sr-only">Previous video</span>
            </button>
            <button type="button" onClick={() => go(1)} className={arrow}>
              <CaretRight />
              <span className="sr-only">Next video</span>
            </button>
          </div>
        </div>
        <div className="pt-6 lg:pl-[54px] lg:pr-10 lg:pt-0">
          <div className="relative inline-block">
            <span
              aria-hidden="true"
              className="absolute left-[calc(100%+20px)] top-[30%] hidden h-px w-[100vw] bg-[#dcdcdc] lg:block"
            />
            <h2
              id={`${id}-h`}
              className="font-display text-[34px] font-bold uppercase leading-[1.1] tracking-[0.02em] text-navy md:text-[46px] lg:text-[55px]"
            >
              Latest
              <br />
              <span className="text-[#282828]">Videos</span>
            </h2>
          </div>
          <p className="live-subtitle mt-8">{subtitle}</p>
          <p className="live-copy mt-6 max-w-[460px]">{body}</p>
          <div className="mt-8">
            <Button href="/latest-video">View all videos</Button>
          </div>
        </div>
      </div>
    </section>
  );
}
