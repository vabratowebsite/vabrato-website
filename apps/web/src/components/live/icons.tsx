import type { SVGProps } from "react";

// Icons for the www.vabrato.com look. Decorative (aria-hidden); the control
// around each one carries its accessible name.
type P = SVGProps<SVGSVGElement> & { size?: number };

const stroke = ({ size = 20, ...rest }: P) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
  ...rest,
});
const solid = ({ size = 20, ...rest }: P) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "currentColor",
  "aria-hidden": true,
  focusable: false,
  ...rest,
});

export const FacebookGlyph = (p: P) => (
  <svg {...solid(p)}>
    <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" />
  </svg>
);
export const InstagramGlyph = (p: P) => (
  <svg {...stroke(p)} strokeWidth={1.8}>
    <rect x="4" y="4" width="16" height="16" rx="4.5" />
    <circle cx="12" cy="12" r="3.6" />
    <circle cx="16.9" cy="7.1" r="0.6" fill="currentColor" stroke="none" />
  </svg>
);
export const YouTubeGlyph = (p: P) => (
  <svg {...solid(p)}>
    <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3L10 15z" />
  </svg>
);
export const YelpGlyph = (p: P) => (
  <svg {...solid(p)}>
    <path d="M12.3 2.6c-.5-.4-4.2.6-4.9 1.3-.3.3-.4.7-.3 1l3.4 5.9c.4.7 1.5.4 1.5-.4V3.6c0-.4-.1-.8-.4-1zM11 13.5l-5.9 1.7c-.5.1-.8.6-.8 1 0 .9 1.2 3.3 1.8 3.7.3.2.8.2 1.1 0l4.6-4.9c.6-.6 0-1.7-.8-1.5zm1.9 1.4c-.5-.6-1.5-.2-1.4.6l.1 6c0 .5.4.9.9.9.9.1 3.3-.9 3.7-1.5.2-.3.2-.7 0-1l-3.3-5zm6.2-5.3c-.6-.9-2.9-2.2-3.5-2.1-.3 0-.6.2-.8.5l-3.2 5.4c-.4.7.3 1.5 1.1 1.2l5.8-2.2c.5-.2.7-.6.6-1.1v-.2-.1-1.4zm.2 5.7-5.8-1.8c-.8-.2-1.4.7-.9 1.3l3.9 4.6c.3.4.8.4 1.2.2.8-.5 2.4-2.7 2.3-3.6 0-.3-.3-.6-.7-.7z" />
  </svg>
);
export const LinkedInGlyph = (p: P) => (
  <svg {...solid(p)}>
    <path d="M6.9 8.8H3.9V20h3V8.8zM5.4 4a1.7 1.7 0 1 0 0 3.5 1.7 1.7 0 0 0 0-3.5zM20 13.6c0-3-1.6-4.9-4.2-4.9-1.4 0-2.4.8-2.8 1.5V8.8h-2.9V20h3v-5.9c0-1.5.6-2.6 2-2.6 1.3 0 1.9 1 1.9 2.6V20h3v-6.4z" />
  </svg>
);
export const PhoneGlyph = (p: P) => (
  <svg {...solid(p)}>
    <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z" />
  </svg>
);
export const MailGlyph = (p: P) => (
  <svg {...stroke(p)}>
    <rect x="3" y="5.5" width="18" height="13" rx="1" />
    <path d="M3.5 6.5 12 13l8.5-6.5" />
  </svg>
);
export const PinGlyph = (p: P) => (
  <svg {...solid(p)}>
    <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
  </svg>
);
export const IdCardGlyph = (p: P) => (
  <svg {...stroke(p)}>
    <rect x="3" y="5" width="18" height="14" rx="1.5" />
    <path d="M7 9.5h4M7 12.5h6M7 15.5h3M15 9h3v4h-3z" />
  </svg>
);
export const SearchGlyph = (p: P) => (
  <svg {...stroke(p)} strokeWidth={2.2}>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="m15 15 5 5" />
  </svg>
);
export const MenuLines = (p: P) => (
  <svg {...stroke({ size: 36, ...p })} viewBox="0 0 36 24" strokeWidth={1.2}>
    <path d="M8 3h28M0 12h36M8 21h28" />
  </svg>
);
export const BurgerGlyph = (p: P) => (
  <svg {...stroke(p)} strokeWidth={2.6} strokeLinecap="butt">
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);
export const CloseGlyph = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const CaretLeft = (p: P) => (
  <svg {...solid({ size: 10, ...p })}>
    <path d="M16 4v16L6 12z" />
  </svg>
);
export const CaretRight = (p: P) => (
  <svg {...solid({ size: 10, ...p })}>
    <path d="M8 4v16l10-8z" />
  </svg>
);
export const CheckCircleGlyph = (p: P) => (
  <svg {...stroke(p)}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.5 2.7 2.7L16.5 9" />
  </svg>
);

/** Line icons for the Buyers, Sellers and Financing step circles. */
export const STEP_ICONS = {
  question: (
    <>
      <circle cx="24" cy="24" r="15" />
      <path d="M19.5 19.5a4.5 4.5 0 1 1 6.4 4.1c-1.2.6-1.9 1.7-1.9 3v1.4" />
      <circle cx="24" cy="32.5" r="0.9" fill="currentColor" />
    </>
  ),
  calendarCheck: (
    <>
      <path d="M8 12h32v22l-6 6H8z" />
      <path d="M8 18h32M34 40v-6h6" />
      <path d="m17 27 5 5 9-9" />
    </>
  ),
  person: (
    <>
      <path d="M18 17a6 6 0 1 1 12 0c0 4.5-2.7 8-6 8s-6-3.5-6-8z" />
      <path d="M10 40c0-7 5-11 9-12l5 4 5-4c4 1 9 5 9 12z" />
    </>
  ),
  house: (
    <>
      <path d="M6 24 24 8l18 16" />
      <path d="M11 20v20h9V29h8v11h9V20" />
      <path d="M33 12V8h4v8" />
    </>
  ),
  houseSearch: (
    <>
      <path d="M6 22 24 7l18 15" />
      <path d="M11 19v21h11M37 19v8" />
      <circle cx="29" cy="31" r="6" />
      <path d="m33.5 35.5 5 5" />
    </>
  ),
  checkCircle: (
    <>
      <circle cx="24" cy="24" r="15" />
      <path d="m17 24.5 5 5 9-10" />
    </>
  ),
  coins: (
    <>
      <ellipse cx="30" cy="12" rx="7" ry="3" />
      <path d="M23 12v16c0 1.7 3.1 3 7 3s7-1.3 7-3V12M23 17c0 1.7 3.1 3 7 3s7-1.3 7-3M23 22.5c0 1.7 3.1 3 7 3s7-1.3 7-3" />
      <ellipse cx="18" cy="24" rx="7" ry="3" />
      <path d="M11 24v13c0 1.7 3.1 3 7 3s7-1.3 7-3V24M11 30c0 1.7 3.1 3 7 3s7-1.3 7-3" />
    </>
  ),
  document: (
    <>
      <path d="M12 6h17l8 8v28H12z" />
      <path d="M29 6v8h8M17 22h15M17 27h15M17 32h15" />
    </>
  ),
  dollar: (
    <>
      <circle cx="24" cy="24" r="15" />
      <path d="M29 17.5c-1-1.5-3-2.5-5-2.5-3 0-5 1.6-5 4s2 3.3 5 4 5 1.8 5 4.3-2.2 4.2-5.2 4.2c-2.3 0-4.3-1-5.3-2.6M24 12v4M24 32v4" />
    </>
  ),
  chart: (
    <>
      <rect x="6" y="10" width="36" height="28" />
      <rect x="9" y="13" width="30" height="22" />
      <path d="m11 29 7-10 8 7 7-9 5 6" />
      <circle cx="18" cy="19" r="1.6" />
      <circle cx="26" cy="26" r="1.6" />
      <circle cx="33" cy="17" r="1.6" />
    </>
  ),
  documentCheck: (
    <>
      <path d="M13 6h15l7 7v13M13 6v34h14" />
      <path d="M28 6v7h7M18 18h11M18 23h11M18 28h7" />
      <path d="m28 36 3 3 7-7" />
    </>
  ),
  folder: (
    <>
      <path d="M6 14h12l3 4h21v20H6z" />
      <path d="M10 14v-4h10l3 4" />
      <path d="M6 22h36" />
    </>
  ),
  wallet: (
    <>
      <path d="M8 16h32v22H8z" />
      <path d="M8 16l22-7 3 7M40 24h-8a3 3 0 0 0 0 6h8" />
      <circle cx="33" cy="27" r="0.9" fill="currentColor" />
    </>
  ),
} as const;

export type StepIcon = keyof typeof STEP_ICONS;
