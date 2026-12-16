import { cx } from "../cx";

export const LADDER_STEPS = ["Watching", "Toured", "Offer made", "In escrow", "Purchased"] as const;
export type LadderStep = (typeof LADDER_STEPS)[number];

/**
 * Buyer status ladder, Watching → Purchased (mockup 05). Steps before the
 * current one read as done. `bar` (redesign stage 3, buyer home cards) keeps
 * the same list for screen readers and draws five segments with the current
 * step's name beside them.
 */
export function StatusLadder({
  current,
  label = "Status",
  variant = "chips",
}: {
  current: LadderStep;
  label?: string;
  variant?: "chips" | "bar";
}) {
  const at = LADDER_STEPS.indexOf(current);
  if (variant === "bar") {
    return (
      <div className="flex items-center gap-3">
        <ol aria-label={label} className="grid flex-1 grid-cols-5 gap-1">
          {LADDER_STEPS.map((s, i) => (
            <li key={s} aria-current={i === at ? "step" : undefined}>
              <span aria-hidden="true" className={cx("block h-1.5", i <= at ? "bg-gold" : "bg-line")} />
              <span className="sr-only">{s}</span>
              {i < at && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ol>
        <span aria-hidden="true" className="flex-none font-body text-caption font-medium text-navy">
          {current}
        </span>
      </div>
    );
  }
  return (
    <ol aria-label={label} className="flex flex-wrap gap-1">
      {LADDER_STEPS.map((s, i) => {
        const state = i < at ? "done" : i === at ? "current" : "todo";
        return (
          <li
            key={s}
            aria-current={state === "current" ? "step" : undefined}
            className={cx(
              "border px-2.5 py-1 font-body text-[10px] font-medium uppercase tracking-label",
              state === "done" && "border-navy-50 bg-navy-50 text-navy",
              state === "current" && "border-navy bg-navy text-gold",
              state === "todo" && "border-line bg-white text-muted",
            )}
          >
            {s}
            {state === "done" && <span className="sr-only"> (done)</span>}
          </li>
        );
      })}
    </ol>
  );
}
