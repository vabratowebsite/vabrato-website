"use client";

import { useId, useState } from "react";
import { CaretLeft, CaretRight } from "./icons";

// "What our clients are saying" (live home page): background strip, white
// quote card with READ MORE and square arrows, photo on the right.
// Manual slides only (no auto-rotation); the live region announces changes.

export interface LiveTestimonial {
  quote: string;
  author: string;
}

const clip = (q: string, n = 300) =>
  q.length > n ? `${q.slice(0, q.lastIndexOf(" ", n)).replace(/[.,;:!?\s]+$/, "")}...` : q;
const arrow =
  "flex h-[60px] w-[60px] items-center justify-center border border-[#a7a7a7]/60 bg-white text-[#282828] hover:bg-navy hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy md:h-[70px] md:w-[70px]";

export function LiveTestimonials({
  items,
  background,
  photo,
}: {
  items: LiveTestimonial[];
  background: string;
  photo: string;
}) {
  const [i, setI] = useState(0);
  const id = useId();
  if (items.length === 0) return null;
  const t = items[i]!;
  const go = (d: number) => setI((x) => (x + d + items.length) % items.length);
  return (
    <section aria-labelledby={`${id}-h`} className="relative pb-10 pt-8 lg:pb-24 lg:pt-6">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[300px] bg-cover bg-center lg:h-[400px]"
        style={{ backgroundImage: `url("${background}")` }}
      >
        <div className="h-full w-full bg-white/60" />
      </div>
      <div className="relative mx-auto max-w-[1140px] px-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo}
          alt=""
          loading="lazy"
          className="absolute right-5 top-[44px] hidden h-[648px] w-[548px] object-cover lg:block xl:w-[615px] xl:right-[-60px]"
        />
        <h2
          id={`${id}-h`}
          className="relative font-display text-[34px] font-bold uppercase leading-[1.1] tracking-[0.02em] text-navy md:text-[46px] lg:text-[55px]"
        >
          What our
          <br />
          <span className="text-[#282828]">
            clients are
            <br />
            saying
          </span>
        </h2>
        <div className="relative z-10 mt-8 flex min-h-[420px] w-full max-w-[653px] flex-col bg-white px-6 pb-10 pt-10 shadow-[0_0_0_1px_rgba(0,0,0,0.03)] md:px-[64px] md:pb-[50px] md:pt-[61px] lg:mt-10 lg:min-h-[536px]">
          <div aria-live="polite" aria-atomic="true" className="flex-1">
            <p className="font-body text-[15px] font-light leading-6 tracking-[0.02em] text-[#666]">
              &ldquo;{clip(t.quote)}&rdquo;
            </p>
            <p className="mt-6 font-body text-[15px] font-light text-[#666]">- {t.author}</p>
            <p className="sr-only">
              Testimonial {i + 1} of {items.length}
            </p>
          </div>
          <div className="mt-10 flex items-center justify-between gap-4">
            <a
              href="/testimonials"
              className="group relative inline-flex min-h-[60px] min-w-[150px] items-center justify-center border border-[#a7a7a7]/60 px-6 font-body text-[14px] uppercase tracking-[0.1em] text-[#282828] hover:bg-navy hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy md:min-h-[70px] md:min-w-[180px]"
            >
              Read more
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-1/2 h-[2px] w-[62%] -translate-x-1/2 bg-[#282828] group-hover:bg-white"
              />
            </a>
            <div className="flex gap-[6px]">
              <button type="button" onClick={() => go(-1)} className={arrow}>
                <CaretLeft />
                <span className="sr-only">Previous testimonial</span>
              </button>
              <button type="button" onClick={() => go(1)} className={arrow}>
                <CaretRight />
                <span className="sr-only">Next testimonial</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
