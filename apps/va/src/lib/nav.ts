import type { UserRole } from "@vabrato/db";

// Agent console navigation (mockup 07). Only pages that exist are listed.

export type ConsolePage =
  | "today"
  | "leads"
  | "members"
  | "listings"
  | "mls"
  | "assistant"
  | "messages"
  | "open-houses"
  | "content"
  | "featured"
  | "reports"
  | "stats"
  | "cmas"
  | "presentations"
  | "deals"
  | "vendors"
  | "profile"
  | "settings"
  | "more";

// Redesign stage 1: five tabs on a phone, eight sidebar rows on a computer,
// a More page for what the tabs do not reach, and a section row for pages
// that belong together. Pure, so the rules are tested without a browser.

export type ConsoleSection = "listings" | "deals" | "reports" | "website";

export interface ConsoleEntry {
  key: ConsolePage | `${ConsoleSection}-section`;
  label: string;
  href: string;
  current: boolean;
  count?: number;
  /** Word read after the count: "new", "unread". */
  countLabel?: string;
  /** One line shown under the label on the More page. */
  description?: string;
}

type Page = Exclude<ConsolePage, "more">;

const PAGES: Record<Page, { label: string; href: string; description: string }> = {
  today: { label: "Today", href: "/", description: "Your briefing and what is due" },
  leads: { label: "Leads", href: "/leads", description: "New enquiries and who has them" },
  members: { label: "Members", href: "/members", description: "People with a portal account" },
  messages: { label: "Messages", href: "/messages", description: "Messages from members" },
  listings: { label: "Our listings", href: "/listings", description: "The office's listings" },
  "open-houses": { label: "Open houses", href: "/open-houses", description: "Open houses for our listings" },
  mls: { label: "MLS sync", href: "/mls", description: "Feed health and recent runs" },
  assistant: { label: "Assistant", href: "/assistant", description: "Ask about your work, drafts and switches" },
  content: { label: "Content", href: "/content", description: "City guides, posts and testimonials" },
  featured: { label: "Featured listings", href: "/featured", description: "Listings pinned on the website" },
  reports: { label: "Seller reports", href: "/reports", description: "Weekly reports for sellers" },
  stats: { label: "Market stats", href: "/stats", description: "Market numbers" },
  cmas: { label: "CMAs", href: "/cmas", description: "Comparative market analyses" },
  presentations: { label: "Presentations", href: "/presentations", description: "Listing presentations" },
  deals: { label: "Deals", href: "/deals", description: "Transactions and their timelines" },
  vendors: { label: "Vendors", href: "/vendors", description: "Escrow, lenders and other contacts" },
  profile: { label: "My profile", href: "/profile", description: "Your public bio and photo" },
  settings: { label: "Settings", href: "/settings", description: "MLS access, lead routing and away" },
};

/** Which pages share a section row. The first page is where the sidebar row links. */
const SECTIONS: Record<ConsoleSection, { label: string; pages: Page[] }> = {
  listings: { label: "Listings", pages: ["listings", "open-houses", "mls"] },
  deals: { label: "Deals", pages: ["deals", "vendors"] },
  reports: { label: "Reports", pages: ["reports", "stats", "cmas", "presentations"] },
  website: { label: "Website", pages: ["content", "featured"] },
};

const SECTION_KEYS = Object.keys(SECTIONS) as ConsoleSection[];
const sectionOf = (page: ConsolePage | null): ConsoleSection | null =>
  page === null || page === "more" ? null : (SECTION_KEYS.find((s) => SECTIONS[s].pages.includes(page)) ?? null);

const MORE: { label: string; pages: Page[] }[] = [
  { label: "People", pages: ["members"] },
  { label: "Listings", pages: SECTIONS.listings.pages },
  { label: "Reports", pages: SECTIONS.reports.pages },
  { label: "Website", pages: SECTIONS.website.pages },
  { label: "Assistant", pages: ["assistant"] },
  { label: "Account", pages: ["profile", "settings"] },
];

/** The section row's accessible name for a page: "Listings", "Deals", "Reports", "Website". */
export function consoleSectionLabel(current: ConsolePage | null): string {
  const s = sectionOf(current);
  return s ? SECTIONS[s].label : "";
}

export function consoleMenu(
  current: ConsolePage | null,
  counts: { unreadMessages?: number; newLeads?: number } = {},
): { tabs: ConsoleEntry[]; side: ConsoleEntry[]; more: { label?: string; items: ConsoleEntry[] }[]; sections: ConsoleEntry[] } {
  const section = sectionOf(current);
  const badge = (page: Page) =>
    page === "leads" && counts.newLeads ? { count: counts.newLeads, countLabel: "new" } : page === "messages" && counts.unreadMessages ? { count: counts.unreadMessages, countLabel: "unread" } : {};
  const page = (key: Page, isCurrent: boolean, label = PAGES[key].label): ConsoleEntry => ({ key, label, href: PAGES[key].href, current: isCurrent, ...badge(key) });
  const row = (s: ConsoleSection): ConsoleEntry => ({ key: `${s}-section`, label: SECTIONS[s].label, href: PAGES[SECTIONS[s].pages[0]!].href, current: section === s });

  // A phone has room for five: the fifth, More, is current on every page the other four do not cover.
  const tabbed: Page[] = ["today", "leads", "deals", "messages"];
  const tab: ConsolePage | null = current === null ? null : section === "deals" ? "deals" : tabbed.some((k) => k === current) ? current : "more";

  return {
    tabs: [...tabbed.map((k) => page(k, tab === k)), { key: "more", label: "More", href: "/more", current: tab === "more" }],
    side: [page("today", current === "today"), page("leads", current === "leads"), page("members", current === "members"), page("messages", current === "messages"), row("listings"), row("deals"), row("reports"), row("website")],
    more: MORE.map((g) => ({ label: g.label, items: g.pages.map((k) => ({ key: k, label: PAGES[k].label, href: PAGES[k].href, current: false, description: PAGES[k].description })) })),
    sections: section ? SECTIONS[section].pages.map((k) => page(k, current === k)) : [],
  };
}

/**
 * Every address the frame links, once: the tabs, the sidebar, More, every
 * section row, the Assistant link in the top bar, and My profile and
 * Settings in the signed-in box. Built from the menu itself, so a page
 * dropped from it shows up in the "loses no destination" test.
 */
export function consoleHrefs(): string[] {
  const m = consoleMenu(null);
  const linked = [...m.tabs, ...m.side, ...m.more.flatMap((g) => g.items)].map((i) => i.href);
  const sectionRows = SECTION_KEYS.flatMap((s) => SECTIONS[s].pages.map((k) => PAGES[k].href));
  return [...new Set([...linked, ...sectionRows, PAGES.assistant.href, PAGES.profile.href, PAGES.settings.href])];
}

export interface ConsoleNavGroup {
  label: string;
  items: { key: ConsolePage; label: string; href: string; count?: number; current: boolean }[];
}

export function consoleNav(current: ConsolePage | null, counts: { unreadMessages?: number; newLeads?: number } = {}): ConsoleNavGroup[] {
  const item = (key: ConsolePage, label: string, href: string, count?: number) => ({
    key,
    label,
    href,
    current: key === current,
    ...(count ? { count } : {}),
  });
  return [
    {
      label: "Staff",
      items: [
        item("today", "Today", "/"),
        item("leads", "Leads", "/leads", counts.newLeads),
        item("members", "Members", "/members"),
        item("messages", "Messages", "/messages", counts.unreadMessages),
        item("listings", "Our listings", "/listings"),
        item("open-houses", "Open houses", "/open-houses"),
        item("mls", "MLS sync", "/mls"),
        item("assistant", "Assistant", "/assistant"),
      ],
    },
    { label: "Website", items: [item("content", "Content", "/content"), item("featured", "Featured listings", "/featured")] },
    { label: "Reports", items: [item("reports", "Seller reports", "/reports"), item("stats", "Market stats", "/stats"), item("cmas", "CMAs", "/cmas"), item("presentations", "Presentations", "/presentations")] },
    { label: "Transactions", items: [item("deals", "Deals", "/deals"), item("vendors", "Vendors", "/vendors")] },
    { label: "Account", items: [item("profile", "My profile", "/profile"), item("settings", "Settings", "/settings")] },
  ];
}

const ROLE_LABEL: Partial<Record<UserRole, string>> = { admin: "Admin", agent: "Agent", va: "VA", tc: "TC" };

/** "Mark Martinho · Admin" for the sidebar footer. */
export function signedInAs(name: string, email: string, role: UserRole): string {
  return `${name.trim() || email} · ${ROLE_LABEL[role] ?? role}`;
}
