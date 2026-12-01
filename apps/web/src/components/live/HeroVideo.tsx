"use client";

import { useEffect, useRef, useState } from "react";

// Full-width background video at the top of the home page (live slideshow).
// Muted and decorative; a pause button meets WCAG 2.2.2, and people who ask
// for reduced motion get the still image instead.
export function HeroVideo({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq?.matches) {
      setReduced(true);
      return;
    }
    const v = ref.current;
    if (!v) return;
    v.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    );
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  return (
    <section
      aria-label="Vabrato Real Estate Services"
      className="relative h-[200px] overflow-hidden bg-[#1b1b1b] sm:h-[320px] md:h-[420px] lg:h-[550px]"
    >
      {reduced ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <video
          ref={ref}
          className="absolute inset-0 h-full w-full object-cover"
          src={src}
          poster={poster}
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
      {!reduced && (
        <button
          type="button"
          onClick={toggle}
          className="absolute bottom-4 left-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span className="sr-only">
            {playing ? "Pause background video" : "Play background video"}
          </span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4v16l13-8z" />}
          </svg>
        </button>
      )}
    </section>
  );
}
