import { cx } from "../cx";
import type { LinkLike } from "./nav";

export interface StatLink {
  key: string;
  value: string;
  label: string;
  href: string;
  /** Draws the number in gold: something new to look at. */
  highlight?: boolean;
}

/**
 * Linked numbers (buyer home band; stage 4 reuses the light tone): each
 * number over its label is one link, named "6 Saved homes".
 */
export function StatLinks({ items, tone, LinkComponent = "a" }: { items: StatLink[]; tone: "dark" | "light"; LinkComponent?: LinkLike }) {
  const dark = tone === "dark";
  return (
    <ul className="grid list-none grid-cols-2 gap-2 sm:grid-cols-4 md:gap-4">
      {items.map((s) => (
        <li key={s.key}>
          <LinkComponent
            href={s.href}
            className={cx(
              "flex min-h-[44px] flex-col gap-1 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
              dark ? "text-white hover:underline focus-visible:outline-gold" : "text-navy hover:underline focus-visible:outline-navy",
            )}
          >
            <span className={cx("font-display text-[32px] leading-none md:text-[40px]", s.highlight && (dark ? "text-gold" : "text-gold-ink"))}>{s.value}</span>{" "}
            <span className={cx("font-body text-body-sm", dark ? "text-white" : "text-ink")}>{s.label}</span>
          </LinkComponent>
        </li>
      ))}
    </ul>
  );
}
