"use client";

import { useActionState, type ReactNode } from "react";
import { submitLead, type LeadFormState } from "@/app/actions/leads";
import type { LeadKind } from "@/lib/leads";
import { SITE_URL } from "@/lib/org";
import { TextField } from "./fields";
import { Turnstile } from "./Turnstile";

// Shared public lead form: name, email, phone, the kind-specific fields passed
// as children, the call/text consent line and the privacy notice at the point
// of collection (review item 4), a honeypot and Turnstile (review item 12).

export function LeadForm({
  kind,
  listingKey,
  citySlug,
  site = "vabrato",
  submitLabel,
  successMessage = "Thanks. An agent will reply within one business day.",
  tone = "light",
  askPhone = true,
  contactFields = true,
  appearance = "default",
  signinToken,
  nextHref,
  children,
}: {
  kind: LeadKind;
  listingKey?: string;
  citySlug?: string;
  site?: "vabrato" | "sancarloslife";
  submitLabel: string;
  successMessage?: string;
  tone?: "light" | "dark";
  askPhone?: boolean;
  /**
   * false: the caller places the name / email / phone fields itself (same
   * field names), as on the live inquiry pages. Field errors then show in
   * the message under the form.
   */
  contactFields?: boolean;
  /** "inline": the live footer / Connect-with-us look (small centered notes, JOIN-style submit). */
  appearance?: "default" | "inline";
  /** Open-house sign-in: the event's link token (kind "open_house_signin"). */
  signinToken?: string;
  /** Shown after sending, e.g. "Next visitor" on the open-house tablet. */
  nextHref?: string;
  children?: ReactNode;
}) {
  const [state, action, pending] = useActionState<LeadFormState, FormData>(submitLead, { status: "idle" });
  const err = state.fieldErrors ?? {};
  const text = tone === "dark" ? "text-white" : "text-ink";
  const muted = tone === "dark" ? "text-white/85" : "text-muted";

  if (state.status === "sent") {
    return (
      <div className="space-y-4">
        <p role="status" className={`font-body text-body ${text}`}>
          {successMessage}
        </p>
        {nextHref && (
          <a href={nextHref} className="inline-flex min-h-[44px] items-center bg-navy px-6 py-3 font-body text-[12px] font-medium uppercase tracking-label text-white focus:outline-none focus:ring-2 focus:ring-navy focus:ring-offset-2">
            Next visitor
          </a>
        )}
      </div>
    );
  }

  return (
    <form action={action} noValidate className="space-y-4">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="site" value={site} />
      {listingKey && <input type="hidden" name="listingKey" value={listingKey} />}
      {citySlug && <input type="hidden" name="citySlug" value={citySlug} />}
      {signinToken && <input type="hidden" name="signinToken" value={signinToken} />}
      {/* Honeypot: hidden from people and assistive tech; bots fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Leave this field empty
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {children}

      {contactFields && (
        <>
          <TextField label="Name" name="name" autoComplete="name" error={err.name} tone={tone} />
          <TextField label="Email (required)" name="email" type="email" autoComplete="email" required error={err.email} tone={tone} />
          {askPhone && <TextField label="Phone" name="phone" type="tel" autoComplete="tel" error={err.phone} tone={tone} />}
        </>
      )}

      {askPhone && (
        <label className={`flex items-start gap-3 font-body ${appearance === "inline" ? "text-[11px] text-[#666]" : `text-body-sm ${text}`}`}>
          <input type="checkbox" name="consentContact" className="mt-1 h-5 w-5 shrink-0 accent-navy" />
          <span>Vabrato agents may call or text me about this request. Message and data rates may apply. Not required.</span>
        </label>
      )}

      <Turnstile />

      <p className={`font-body ${appearance === "inline" ? "text-center text-[11px] text-[#666]" : `text-caption ${muted}`}`}>
        We use your details only to answer this request. See our{" "}
        <a href={`${site === "sancarloslife" ? SITE_URL : ""}/privacy`} className="underline">
          privacy notice
        </a>
        .
      </p>

      {state.status === "error" && state.message && (
        <p role="alert" className={`font-body text-body-sm font-medium ${tone === "dark" ? "text-white" : "text-red"}`}>
          {state.message}
          {!contactFields && Object.values(err).length > 0 && ` ${Object.values(err).join(" ")}`}
        </p>
      )}

      {/* www.vabrato.com submit: outlined caps box with the short dark bar. */}
      <button
        type="submit"
        disabled={pending}
        className={`group relative min-h-[60px] items-center justify-center border px-6 py-3 font-body text-[14px] uppercase tracking-[0.1em] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60 ${
          appearance === "inline" ? "mx-auto flex min-w-[150px]" : "inline-flex w-full"
        } ${
          tone === "dark"
            ? "border-white/70 text-white hover:bg-white hover:text-navy focus-visible:ring-white focus-visible:ring-offset-navy"
            : "border-[#a7a7a7]/60 bg-white text-[#282828] hover:bg-navy hover:text-white focus-visible:ring-navy"
        }`}
      >
        {pending ? "Sending…" : submitLabel}
        <span aria-hidden="true" className={`absolute bottom-0 left-1/2 h-[2px] w-[40%] -translate-x-1/2 ${tone === "dark" ? "bg-white group-hover:bg-navy" : "bg-[#282828] group-hover:bg-white"}`} />
      </button>
    </form>
  );
}
