"use client";

import { useId, useState } from "react";

const Stars = () => (
  <span aria-hidden="true" className="flex justify-center gap-[3px] text-[#f5a623]">
    {[0, 1, 2, 3, 4].map((i) => (
      <svg key={i} width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
      </svg>
    ))}
  </span>
);

/** Testimonial card from the live page: stars, quote (shortened, with Read more), name. */
export function TestimonialCard({
  quote,
  name,
  featured = false,
}: {
  quote: string;
  name: string;
  featured?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const n = featured ? 260 : 220;
  const long = quote.length > n;
  const shown =
    open || !long
      ? quote
      : `${quote.slice(0, quote.lastIndexOf(" ", n)).replace(/[.,;:\s]+$/, "")}...`;
  return (
    <figure
      className={`flex h-full flex-col items-center justify-center border border-[#e1e1e1] bg-white text-center ${featured ? "px-6 py-12 md:px-[80px] md:py-[60px]" : "px-6 py-10 md:px-[60px]"}`}
    >
      <Stars />
      <blockquote
        id={id}
        className={`mt-6 whitespace-pre-line font-body font-light tracking-[0.02em] text-[#555] ${featured ? "text-[16px] leading-[1.9] md:text-[18px]" : "text-[13px] leading-[1.75]"}`}
      >
        {shown}
      </blockquote>
      <figcaption
        className={`mt-5 font-body font-medium text-[#444] ${featured ? "text-[16px]" : "text-[13px]"}`}
      >
        {name}
      </figcaption>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="mt-4 font-body text-[12px] uppercase tracking-[0.1em] text-navy underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
        >
          {open ? "Show less" : "Read more"}
          <span className="sr-only"> from {name}</span>
        </button>
      )}
    </figure>
  );
}
