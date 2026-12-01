import type { ReactNode } from "react";
import { TwoTone } from "@vabrato/ui/web";

// Home-page section heading: big navy/charcoal caps with a hairline running
// out to the page edge (left or right), as on www.vabrato.com.
export function LiveTitle({
  title,
  accentWords,
  line = "none",
  as: H = "h2",
  className = "",
  children,
  id,
}: {
  title: string | ReactNode;
  accentWords?: number;
  line?: "left" | "right" | "none";
  as?: "h1" | "h2" | "h3";
  className?: string;
  children?: ReactNode;
  id?: string;
}) {
  return (
    <div className={`relative inline-block max-w-full ${className}`}>
      {line !== "none" && (
        <span
          aria-hidden="true"
          className={`absolute top-1/2 hidden h-px w-[100vw] bg-[#dcdcdc] lg:block ${line === "left" ? "right-[calc(100%+20px)]" : "left-[calc(100%+20px)]"}`}
        />
      )}
      <H
        id={id}
        className="font-display text-[34px] font-bold uppercase leading-[1.1] tracking-[0.02em] text-navy md:text-[46px] lg:text-[55px]"
      >
        {typeof title === "string" ? <TwoTone title={title} accentWords={accentWords} /> : title}
      </H>
      {children}
    </div>
  );
}
