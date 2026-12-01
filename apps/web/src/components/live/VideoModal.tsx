"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CloseGlyph } from "./icons";

// Click-to-play YouTube pop-up (live "Video Popup"). Nothing loads from
// YouTube until the visitor opens it; youtube-nocookie.com is used.
export function VideoModal({
  youtubeId,
  title,
  children,
  className,
}: {
  youtubeId: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
        <span className="sr-only">Play video: {title}</span>
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        aria-label={title}
        className="w-[min(960px,92vw)] bg-black p-0 backdrop:bg-black/80"
      >
        <div className="flex justify-end bg-black">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-2 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          >
            <CloseGlyph size={24} />
            <span className="sr-only">Close video</span>
          </button>
        </div>
        {open && (
          <iframe
            className="aspect-video w-full"
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&autoplay=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        )}
      </dialog>
    </>
  );
}

/** The live site's round play button (white ring + triangle). */
export function PlayBadge({ size = 103 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 103 103"
      aria-hidden="true"
      className="drop-shadow-md"
    >
      <circle cx="51.5" cy="51.5" r="49" fill="rgba(0,0,0,0.12)" stroke="white" strokeWidth="3" />
      <path
        d="M41 33v37l30-18.5z"
        fill="none"
        stroke="white"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
