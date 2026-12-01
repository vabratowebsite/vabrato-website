import { LIVE_SOCIAL } from "@/lib/live/site";
import { SocialIcon } from "./SocialIcon";

/** Fixed column of navy social circles on the right edge (live home page, desktop). */
export function SocialRail() {
  return (
    <nav
      aria-label="Vabrato on social media"
      className="fixed right-[35px] top-[318px] z-30 hidden lg:block"
    >
      <ul className="flex flex-col gap-[16px]">
        {LIVE_SOCIAL.map((s) => (
          <li key={s.network}>
            <a
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[#121d57] text-white transition-colors hover:bg-gold hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
            >
              <SocialIcon network={s.network} size={18} />
              <span className="sr-only">{s.label} (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
