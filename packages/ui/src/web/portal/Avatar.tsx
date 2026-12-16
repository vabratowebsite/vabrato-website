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
 * link is 44 px square. Its accessible name is the initials, then `label`
 * ("OO, My profile, signed in as Olive Owner"), so the name starts with what
 * is seen (WCAG 2.5.3, redesign stage 5).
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
      aria-label={`${initials}, ${label}`}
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

/** Initials for the avatar: "Jordan Lee" → "JL"; falls back to the email. One copy for both apps (redesign stage 5). */
export function initials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const picked = parts.length >= 2 ? [parts[0]!, parts[parts.length - 1]!] : parts.length === 1 ? [parts[0]!] : [email];
  return picked
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
}
