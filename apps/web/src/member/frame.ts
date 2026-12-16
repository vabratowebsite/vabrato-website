import { initials } from "@vabrato/ui/web";
import { memberNav, memberSectionLabel, memberSections, memberTab, type MemberNavEntry, type NavOpts, type PortalPage } from "./nav";
import { buys, homeFor, type MemberRole } from "./roles";

// What the portal frame shows for one member on one page: which of the five
// items is current, the section row, and the top-bar entries. Pure, so the
// rules are tested without a database (MemberShell supplies the inputs).

export interface MemberFrameInput {
  role: MemberRole;
  current: PortalPage;
  opts: NavOpts;
  unseenAlerts: number;
  name: string;
  email: string;
}

type Marked = MemberNavEntry & { current: boolean };

export interface MemberFrame {
  primary: Marked[];
  sections: Marked[];
  sectionsLabel: string;
  /** Where the logo links: the member's home screen. */
  homeHref: string;
  /** Shown only while the assistant is on. */
  askVabrato: { href: "/my/assistant"; current: boolean } | null;
  /** "What changed": buyers only, as before the redesign. */
  bell: { href: "/my/alerts"; unseen: number; current: boolean } | null;
  avatar: { href: "/my/account"; initials: string; label: string; current: boolean };
}

export function memberFrame({ role, current, opts, unseenAlerts, name, email }: MemberFrameInput): MemberFrame {
  // Opening Messages marks them read, so its badge is cleared on that page.
  const navOpts = current === "messages" ? { ...opts, unreadMessages: 0 } : opts;
  const tab = memberTab(role, current);
  return {
    primary: memberNav(role, navOpts).primary.map((i) => ({ ...i, current: i.key === tab })),
    sections: memberSections(role, current, navOpts).map((i) => ({ ...i, current: i.key === current })),
    sectionsLabel: memberSectionLabel(current),
    homeHref: homeFor(role),
    askVabrato: opts.assistant ? { href: "/my/assistant", current: current === "assistant" } : null,
    bell: buys(role) ? { href: "/my/alerts", unseen: unseenAlerts, current: current === "alerts" } : null,
    avatar: { href: "/my/account", initials: initials(name, email), label: `Account and alerts, signed in as ${name.trim() || email}`, current: current === "account" },
  };
}
