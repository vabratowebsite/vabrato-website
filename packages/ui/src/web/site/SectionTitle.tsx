import type { ReactNode } from "react";
import { cx } from "../cx";
import { Button } from "./Button";

export interface SectionTitleProps {
  title: string;
  /**
   * How many leading words are navy; the rest are charcoal, as in the live
   * site's "MEET VABRATO" or "SOLD PROPERTIES". Default: the whole title is navy.
   */
  accentWords?: number;
  eyebrow?: string;
  /** Optional outlined action on the right, e.g. "View all for sale". */
  action?: { label: string; href: string };
  as?: "h1" | "h2" | "h3";
  tone?: "light" | "dark";
  /** Draw the hairline between the title and the action. */
  hairline?: boolean;
  children?: ReactNode;
  className?: string;
}

/** Uppercase Bodoni title + hairline + outlined button (mockups 01, 09). */
export function SectionTitle({
  title,
  accentWords,
  eyebrow,
  action,
  as: H = "h2",
  tone = "light",
  hairline = true,
  children,
  className,
}: SectionTitleProps) {
  return (
    <div className={cx("mb-8", className)}>
      {eyebrow && (
        <p
          className={cx(
            "mb-3 font-body text-[13px] font-normal uppercase tracking-[0.4em]",
            tone === "light" ? "text-[#666]" : "text-white/80",
          )}
        >
          {eyebrow}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-6">
        <H
          className={cx(
            "font-display text-[34px] font-bold uppercase leading-[1.1] tracking-[0.02em] md:text-[48px] lg:text-[55px]",
            tone === "light" ? "text-navy" : "text-white",
          )}
        >
          <TwoTone title={title} accentWords={accentWords} tone={tone} />
        </H>
        {hairline && (
          <span
            aria-hidden="true"
            className={cx(
              "hidden h-px flex-1 md:block",
              tone === "light" ? "bg-line" : "bg-white/30",
            )}
          />
        )}
        {action && (
          <Button
            href={action.href}
            size="sm"
            variant={tone === "light" ? "outline" : "ghost-dark"}
          >
            {action.label}
          </Button>
        )}
      </div>
      {children && (
        <div
          className={cx(
            "mt-4 max-w-2xl font-body text-[15px] font-light leading-6 tracking-[0.02em]",
            tone === "light" ? "text-[#666]" : "text-white/80",
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** Navy lead words + charcoal remainder (www.vabrato.com headings). */
export function TwoTone({
  title,
  accentWords,
  tone = "light",
}: {
  title: string;
  accentWords?: number;
  tone?: "light" | "dark";
}) {
  const words = title.split(" ");
  if (accentWords === undefined || accentWords >= words.length || tone === "dark")
    return <>{title}</>;
  return (
    <>
      {words.slice(0, accentWords).join(" ")}{" "}
      <span className="text-[#282828]">{words.slice(accentWords).join(" ")}</span>
    </>
  );
}

/** Small uppercase gold label used above headings. */
export function Eyebrow({
  children,
  tone = "light",
  className,
}: {
  children: ReactNode;
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <p
      className={cx(
        "font-body text-label font-medium uppercase tracking-wide",
        tone === "light" ? "text-gold-ink" : "text-gold",
        className,
      )}
    >
      {children}
    </p>
  );
}
