"use client";

import { useId } from "react";
import { LeadForm } from "@/components/forms/LeadForm";

// "Sign up to our email newsletter" (live footer): Email, Phone, JOIN.
// Built on LeadForm, so the privacy notice, consent line, honeypot and
// Turnstile are the same as every public form (review items 4 and 12).
const input =
  "block w-full border-0 border-b border-[#8a8a8a] bg-transparent px-[14px] py-[10px] font-body text-[14px] tracking-[0.05em] text-[#282828] placeholder:text-[#282828] focus:border-navy focus:outline-none focus:ring-0";

export function FooterNewsletter() {
  const id = useId();
  return (
    <section aria-labelledby={`${id}-t`} className="mx-auto w-full max-w-[440px]">
      <h2
        id={`${id}-t`}
        className="mb-6 text-center font-body text-[15px] font-medium uppercase tracking-[0.2em] text-[#181818]"
      >
        Sign up to our email newsletter
      </h2>
      <LeadForm
        kind="newsletter"
        contactFields={false}
        appearance="inline"
        submitLabel="Join"
        successMessage="Thanks for signing up."
      >
        <div className="space-y-1">
          <label htmlFor={`${id}-e`} className="sr-only">
            Email (required)
          </label>
          <input
            id={`${id}-e`}
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="Email"
            className={input}
          />
          <label htmlFor={`${id}-p`} className="sr-only">
            Phone
          </label>
          <input
            id={`${id}-p`}
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="Phone"
            className={input}
          />
        </div>
      </LeadForm>
    </section>
  );
}
