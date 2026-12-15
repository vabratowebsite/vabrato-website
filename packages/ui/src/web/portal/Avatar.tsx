import type { ElementType } from "react";
import { cx, focusLight } from "../cx";

/** Round initials avatar for the top bar. */
export function Avatar({ initials, label }: { initials: string; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full bg-navy font-body text-caption font-bold text-white"
    >
      {initials}
    </span>
  );
}

/**
 * The avatar as a link (to Account, or to My profile in the console). The
 * link is 44 px square; `label` is its whole accessible name.
 */
export function AvatarLink({
  initials,
  label,
  href,
  current,
  LinkComponent: L = "a",
}: {
  initials: string;
  label: string;
  href: string;
  current?: boolean;
  LinkComponent?: ElementType;
}) {
  return (
    <L
      href={href}
      aria-label={label}
      aria-current={current ? "page" : undefined}
      className={cx("flex h-11 w-11 flex-none items-center justify-center", focusLight)}
    >
      <span
        aria-hidden="true"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-navy font-body text-caption font-bold text-white"
      >
        {initials}
      </span>
    </L>
  );
}
