"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { hasAuthCookie } from "@/member/cookie";
import { LIVE_IMAGES } from "@/lib/live/media";
import { LIVE_NAV, LIVE_SOCIAL } from "@/lib/live/site";
import { ORG } from "@/lib/org";
import { BurgerGlyph, CloseGlyph, MailGlyph, MenuLines, PhoneGlyph, SearchGlyph } from "./icons";
import { SocialIcon } from "./SocialIcon";

// The www.vabrato.com header: centered logo, dot-separated caps menu with
// drop-downs, MENU + navy search square on the right, and the phone / email /
// burger bar on phones. The new site's Sign in / Join links sit top left
// (My portal when signed in). Public pages stay static: the signed-in state is
// read from the auth cookie in the browser.

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";
const tel = (n: string) => `tel:+1${n.replace(/[^\d]/g, "")}`;

export function LiveHeader() {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const menuId = useId();
  useEffect(() => setSignedIn(hasAuthCookie(document.cookie)), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const account = signedIn ? (
    <a href="/my" className={`hover:text-navy ${focus}`}>
      My portal
    </a>
  ) : (
    <>
      <a href="/sign-in" className={`hover:text-navy ${focus}`}>
        Sign in
      </a>
      <span aria-hidden="true" className="mx-2 text-[#c4c4c4]">
        |
      </span>
      <a href="/join" className={`hover:text-navy ${focus}`}>
        Join free
      </a>
    </>
  );

  return (
    <header className="relative z-40 bg-white">
      {/* Phone bar (live mobile header) */}
      <div className="flex h-[52px] items-center justify-between bg-white px-5 shadow-[0_2px_6px_rgba(0,0,0,0.12)] lg:hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen(true)}
          className={`p-2 text-black ${focus}`}
        >
          <BurgerGlyph size={26} />
          <span className="sr-only">Open menu</span>
        </button>
        <a href={tel(ORG.phones[0].number)} className={`p-2 text-black ${focus}`}>
          <PhoneGlyph size={22} />
          <span className="sr-only">Call {ORG.phones[0].number}</span>
        </a>
        <a href="/contact" className={`p-2 text-black ${focus}`}>
          <MailGlyph size={28} strokeWidth={1.8} />
          <span className="sr-only">Contact us</span>
        </a>
      </div>

      <div className="relative mx-auto max-w-[1440px] px-5 pb-6 pt-5 lg:pb-5 lg:pt-[22px]">
        <div className="absolute left-5 top-4 hidden font-body text-[12px] uppercase tracking-[0.12em] text-[#666] lg:left-10 lg:top-8 lg:block">
          {account}
        </div>

        <Link href="/" className={`mx-auto block w-[165px] ${focus}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={LIVE_IMAGES.logo}
            alt="Vabrato Real Estate Services"
            width={496}
            height={313}
            className="h-auto w-full"
          />
        </Link>

        <div className="absolute bottom-6 right-4 flex flex-col items-center gap-4 lg:bottom-auto lg:right-10 lg:top-10">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen(true)}
            className={`hidden flex-col items-center text-[#181818] lg:flex ${focus}`}
          >
            <MenuLines />
            <span className="mt-1 font-display text-[11px] uppercase tracking-[0.1em]">Menu</span>
          </button>
          <a
            href="/search"
            className={`flex h-10 w-10 items-center justify-center bg-navy text-white hover:bg-navy-deep ${focus}`}
          >
            <SearchGlyph size={18} />
            <span className="sr-only">Search homes</span>
          </a>
        </div>

        <nav aria-label="Main" className="mt-6 hidden lg:block">
          <ul className="flex items-center justify-center">
            {LIVE_NAV.map((item, i) => (
              <li key={item.href} className="group relative flex items-center">
                {i > 0 && (
                  <span
                    aria-hidden="true"
                    className="mx-[22px] h-[5px] w-[5px] rounded-full bg-[#c9c9c9]"
                  />
                )}
                <a
                  href={item.href}
                  className={`font-body text-[14px] uppercase leading-none tracking-[0.1em] text-[#181818] hover:text-navy ${focus}`}
                >
                  {item.label}
                </a>
                {item.children && (
                  <ul className="invisible absolute left-1/2 top-full z-50 min-w-[230px] -translate-x-1/2 bg-white pt-4 opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.12)] transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                    {item.children.map((c) => (
                      <li key={c.href}>
                        <a
                          href={c.href}
                          className={`block border-b border-[#eee] px-5 py-3 text-center font-body text-[12px] uppercase tracking-[0.1em] text-[#181818] hover:bg-navy hover:text-white ${focus}`}
                        >
                          {c.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/* Slide-out menu (live "MENU" panel) */}
      <div
        id={menuId}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        hidden={!open}
        className="fixed inset-0 z-50"
      >
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={() => setOpen(false)}
          className="absolute inset-0 bg-black/50"
        />
        <div className="absolute right-0 top-0 h-full w-full max-w-[420px] overflow-y-auto bg-navy px-8 pb-10 pt-6 text-white">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-2 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            >
              <CloseGlyph size={28} />
              <span className="sr-only">Close menu</span>
            </button>
          </div>
          <nav aria-label="Menu">
            <ul className="space-y-5">
              {LIVE_NAV.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="font-display text-[22px] font-bold uppercase tracking-[0.04em] text-white hover:text-gold"
                  >
                    {item.label}
                  </a>
                  {item.children && (
                    <ul className="mt-2 space-y-1.5 border-l border-white/25 pl-4">
                      {item.children.map((c) => (
                        <li key={c.href}>
                          <a
                            href={c.href}
                            className="font-body text-[13px] uppercase tracking-[0.1em] text-white/80 hover:text-gold"
                          >
                            {c.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
              <li className="border-t border-white/20 pt-5 font-body text-[13px] uppercase tracking-[0.12em] text-white/90 [&_a:hover]:text-gold">
                {account}
              </li>
            </ul>
          </nav>
          <div className="mt-8 space-y-2 border-t border-white/20 pt-6 font-body text-[14px] tracking-[0.06em] text-white/90">
            {ORG.phones.map((p) => (
              <a
                key={p.number}
                href={tel(p.number)}
                className="flex items-center gap-3 hover:text-gold"
              >
                <PhoneGlyph size={14} className="text-gold" /> {p.number}
              </a>
            ))}
            {ORG.emails.map((e) => (
              <a key={e} href={`mailto:${e}`} className="flex items-center gap-3 hover:text-gold">
                <MailGlyph size={14} className="text-gold" /> {e}
              </a>
            ))}
          </div>
          <ul className="mt-6 flex gap-3">
            {LIVE_SOCIAL.map((s) => (
              <li key={s.network}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/40 text-white hover:bg-white hover:text-navy"
                >
                  <SocialIcon network={s.network} size={16} />
                  <span className="sr-only">{s.label} (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </header>
  );
}
