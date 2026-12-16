import { memberNav, type MemberNavEntry } from "./nav";
import type { MemberRole } from "./roles";

// The public pages where a signed-in member keeps their portal bar on a
// phone: home search and a listing. Search is one of a buyer's five items,
// so without the bar it would feel like leaving the portal. Pure, so the
// rule is tested without a browser (MemberTabBar supplies the inputs).

/** True on /search and on /listing/<key> (and anything under a listing). */
export function carriesMemberTabs(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return path === "/search" || path.startsWith("/listing/");
}

/**
 * The member's five items for one of those pages, or null on every other
 * page. Search is current when it is one of the five (buyers); otherwise
 * More is, because that is where this member finds Search.
 */
export function publicTabs(pathname: string, nav: { role: MemberRole; unreadMessages: number }): (MemberNavEntry & { current: boolean })[] | null {
  if (!carriesMemberTabs(pathname)) return null;
  const { primary } = memberNav(nav.role, { unreadMessages: nav.unreadMessages });
  const current = primary.some((i) => i.key === "search") ? "search" : "more";
  return primary.map((i) => ({ ...i, current: i.key === current }));
}
