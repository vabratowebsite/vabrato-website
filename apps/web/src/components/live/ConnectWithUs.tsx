"use client";

import { useId } from "react";
import { LeadForm } from "@/components/forms/LeadForm";
import { LIVE_IMAGES } from "@/lib/live/media";

// "Connect with us" band (live About and agent pages): photo background,
// big title on the left, white card with Name / Email / SIGN UP NOW. Built
// on LeadForm (privacy notice, honeypot, Turnstile) as a newsletter lead.
export function ConnectWithUs({ title = ["Connect", "with us"] }: { title?: [string, string] }) {
  const id = useId();
  const input =
    "block w-full border-0 border-b border-[#bcbcbc] bg-transparent px-0 py-2 font-body text-[13px] text-[#282828] placeholder:text-[#777] focus:border-navy focus:outline-none focus:ring-0";
  return (
    <section
      aria-labelledby={`${id}-h`}
      className="relative mt-10 bg-cover bg-center"
      style={{ backgroundImage: `url("${LIVE_IMAGES.connectBg}")` }}
    >
      <div aria-hidden="true" className="absolute inset-0 bg-white/70" />
      <div className="relative mx-auto grid max-w-[1140px] items-center gap-8 px-5 py-14 lg:grid-cols-[1fr_520px] lg:py-0">
        <h2
          id={`${id}-h`}
          className="font-display text-[34px] font-bold uppercase leading-[1.05] tracking-[0.02em] text-navy md:text-[46px] lg:text-[55px]"
        >
          {title[0]}
          <br />
          <span className="text-[#282828]">{title[1]}</span>
        </h2>
        <div className="bg-white px-8 py-10 lg:my-[-1px] lg:px-[60px] lg:py-[70px]">
          <p className="font-[Georgia,'Times_New_Roman',serif] text-[19px] leading-[1.5] text-[#282828]">
            Sign up to get latest market trends and updates about real estate industry.
          </p>
          <div className="mt-6">
            <LeadForm
              kind="newsletter"
              contactFields={false}
              askPhone={false}
              appearance="inline"
              submitLabel="Sign up now"
              successMessage="Thanks for signing up."
            >
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${id}-n`} className="sr-only">
                    Name
                  </label>
                  <input
                    id={`${id}-n`}
                    name="name"
                    autoComplete="name"
                    placeholder="Name"
                    className={input}
                  />
                </div>
                <div>
                  <label htmlFor={`${id}-e`} className="sr-only">
                    Email address (required)
                  </label>
                  <input
                    id={`${id}-e`}
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="Email Address"
                    className={input}
                  />
                </div>
              </div>
            </LeadForm>
          </div>
        </div>
      </div>
    </section>
  );
}
