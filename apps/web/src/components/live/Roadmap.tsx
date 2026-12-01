import { STEP_ICONS, type StepIcon } from "./icons";

// Step circles from the live Buyers / Sellers / Financing pages. The current
// step is greyed out, as on www.vabrato.com.
export function Roadmap({
  label,
  base,
  steps,
  current,
}: {
  label: string;
  base: string;
  steps: { slug: string; title: string; icon: StepIcon }[];
  current?: string;
}) {
  return (
    <nav aria-label={label} className="my-10">
      <ol className="flex flex-wrap justify-center gap-x-1 gap-y-3 md:gap-x-[6px]">
        {steps.map((s) => {
          const active = s.slug === current;
          return (
            <li key={s.slug}>
              <a
                href={`${base}/${s.slug}`}
                aria-current={active ? "page" : undefined}
                className={`flex h-[104px] w-[104px] flex-col items-center justify-center rounded-full border bg-white px-2 text-center transition-colors md:h-[120px] md:w-[120px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
                  active
                    ? "border-[#bdbdbd] text-[#767676]"
                    : "border-[#282828] text-[#181818] hover:border-navy hover:bg-navy hover:text-white"
                }`}
              >
                <svg
                  viewBox="0 0 48 48"
                  width={40}
                  height={40}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  {STEP_ICONS[s.icon]}
                </svg>
                <span className="mt-1.5 font-body text-[10px] leading-[1.15] md:text-[11px]">
                  {s.title}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
