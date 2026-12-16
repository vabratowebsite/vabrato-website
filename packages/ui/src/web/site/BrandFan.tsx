import { cx } from "../cx";

// One wing of the fan; the other is its mirror image.
const WING = ["M4 4C60 6 100 28 116 56", "M26 4C70 6 96 28 104 56", "M48 4C80 6 92 28 92 56", "M70 4C90 6 88 28 80 56"];

/**
 * The fan from the Vabrato logo, redrawn as strokes. Decorative only: used
 * faintly on navy headers and where a listing photo is missing. Colour comes
 * from the text colour (gold by default).
 */
export function BrandFan({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 240 60"
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      className={cx("text-gold", className)}
    >
      {WING.map((d) => (
        <path key={d} d={d} />
      ))}
      <g transform="translate(240 0) scale(-1 1)">
        {WING.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
