import type { ElementType, ReactNode } from "react";
import { cx, focusDarkInset, focusLightInset } from "../cx";

// Navigation pieces for the portal and the console (redesign stage 1):
// a bottom tab bar below md, a top bar or a sidebar from md up, and a row of
// section links. All of them are plain <nav> landmarks with links; the
// current page is marked with aria-current, a gold bar and bold text, so it
// never relies on colour alone.

export interface AppNavItem {
  key: string;
  label: string;
  href: string;
  icon?: ReactNode;
  /** Badge number. No badge when 0 or undefined. Shown as "99+" above 99. */
  count?: number;
  /** Word spoken after the number: "unread", "new". Default "new". */
  countLabel?: string;
  current?: boolean;
  /** One line under the label on the More list. */
  description?: string;
}

export interface AppNavGroup {
  label?: string;
  items: AppNavItem[];
}

/** Anything that renders a link from `href`, `className` and aria props: "a" or next/link. */
export type LinkLike = ElementType;

interface NavProps {
  items: AppNavItem[];
  /** Accessible name of the nav landmark. */
  label: string;
  LinkComponent?: LinkLike;
}

/** Count badge: the number for the eye, the number and a word for screen readers. */
function Badge({ count, word = "new", className }: { count?: number; word?: string; className?: string }) {
  if (!count || count < 1) return null;
  const shown = count > 99 ? "99+" : String(count);
  return (
    <span
      className={cx(
        "flex h-5 min-w-[20px] flex-none items-center justify-center rounded-pill bg-gold px-1.5 font-body text-[11px] font-bold leading-none text-ink",
        className,
      )}
    >
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">
        {" "}
        {shown} {word}
      </span>
    </span>
  );
}

/** Bottom tab bar for phones: up to five links, icon over label. Hidden from md up. */
export function TabBar({
  items,
  label,
  LinkComponent: L = "a",
  position = "fixed",
}: NavProps & {
  /** "static" keeps the bar in the flow (style guide). */
  position?: "fixed" | "static";
}) {
  return (
    <nav
      aria-label={label}
      className={cx(
        "border-t border-line bg-white pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] md:hidden print:hidden",
        position === "fixed" && "app-tab-bar fixed inset-x-0 bottom-0 z-40",
      )}
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((it) => (
          <li key={it.key} className="flex">
            <L
              href={it.href}
              aria-current={it.current ? "page" : undefined}
              className={cx(
                "relative flex min-h-[64px] flex-1 flex-col items-center justify-center gap-1 border-t-[3px] px-1 pb-1 font-body text-[11px] leading-tight",
                it.current ? "border-gold font-bold text-navy" : "border-transparent font-medium text-muted hover:text-navy",
                focusLightInset,
              )}
            >
              {it.icon && (
                <span aria-hidden="true" className="flex h-[22px] items-center">
                  {it.icon}
                </span>
              )}
              <span className="text-center">{it.label}</span>
              <Badge count={it.count} word={it.countLabel} className="absolute left-1/2 top-1.5 ml-1.5" />
            </L>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The same links across the top bar, from md up (members). From md to lg the
 * bar also holds the logo, AI Assistant, the bell and the avatar in under
 * 1024 px, so the links take less side padding there.
 */
export function TopNav({ items, label, LinkComponent: L = "a" }: NavProps) {
  return (
    <nav aria-label={label} className="hidden md:block">
      <ul className="flex items-stretch gap-1">
        {items.map((it) => (
          <li key={it.key} className="flex">
            <L
              href={it.href}
              aria-current={it.current ? "page" : undefined}
              className={cx(
                "flex min-h-[64px] items-center gap-2 border-y-[3px] border-t-transparent px-2 font-body lg:px-3 text-body-sm",
                it.current ? "border-b-gold font-bold text-navy" : "border-b-transparent font-medium text-ink hover:text-navy",
                focusLightInset,
              )}
            >
              <span>{it.label}</span>
              <Badge count={it.count} word={it.countLabel} />
            </L>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Sidebar rows on navy, from md up (console). */
export function SideNav({ items, label, LinkComponent: L = "a" }: NavProps) {
  return (
    <nav aria-label={label}>
      <ul>
        {items.map((it) => (
          <li key={it.key}>
            <L
              href={it.href}
              aria-current={it.current ? "page" : undefined}
              className={cx(
                "flex min-h-[44px] items-center gap-3 border-l-4 px-5 font-body text-body-sm",
                it.current ? "border-gold bg-white/10 font-medium text-white" : "border-transparent text-white/90 hover:bg-white/5",
                focusDarkInset,
              )}
            >
              {it.icon && (
                <span aria-hidden="true" className="flex w-5 flex-none justify-center">
                  {it.icon}
                </span>
              )}
              <span className="flex-1">{it.label}</span>
              <Badge count={it.count} word={it.countLabel} />
            </L>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A row of links to the pages of one section, under the page header. Nothing below two items. */
export function SectionTabs({ items, label, LinkComponent: L = "a" }: NavProps) {
  if (items.length < 2) return null;
  return (
    <nav aria-label={label}>
      <ul className="flex gap-1 overflow-x-auto whitespace-nowrap px-1 md:px-6">
        {items.map((it) => (
          <li key={it.key} className="flex flex-none">
            <L
              href={it.href}
              aria-current={it.current ? "page" : undefined}
              className={cx(
                "flex min-h-[48px] items-center gap-2 border-y-[3px] border-t-transparent px-3 font-body text-body-sm",
                it.current ? "border-b-gold font-bold text-navy" : "border-b-transparent font-medium text-ink hover:text-navy",
                focusLightInset,
              )}
            >
              <span>{it.label}</span>
              <Badge count={it.count} word={it.countLabel} />
            </L>
          </li>
        ))}
      </ul>
    </nav>
  );
}
