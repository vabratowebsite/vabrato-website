import { buys, sells, type MemberRole } from "./roles";

// Portal navigation by role (mockup 00: "one login; role decides which
// sections show; Both sees both"). Redesign stage 1: five primary items per
// role (the bottom bar on a phone, the top bar on a computer), a More page
// for everything else, and section rows for pages that belong together.
// Only pages that exist are listed.

export type PortalPage = "buyer" | "alerts" | "saved" | "searches" | "compare" | "tours" | "sold" | "seller" | "seller-performance" | "documents" | "messages" | "assistant" | "todos" | "drafts" | "flyers" | "account" | "more";

export type MemberNavKey = PortalPage | "search" | "home-value" | "pre-sale";

/**
 * `vow`: show "Sold near me" (vow_enabled on; the page asks for the terms if
 * needed). `unreadMessages`: badge on Messages. `assistant`: show Ask
 * Vabrato (the master switch and at least one member feature on, S5b).
 * `todos`: show My to-dos (summarizing is on, or the member has to-dos).
 * `drafts`: show My drafts (a draft switch is on, or the member has drafts).
 * `flyers`: show My flyers to sellers (the flyer switch is on, or they have flyers).
 */
export interface NavOpts {
  vow?: boolean;
  unreadMessages?: number;
  assistant?: boolean;
  todos?: boolean;
  drafts?: boolean;
  flyers?: boolean;
}

export interface MemberNavEntry {
  key: MemberNavKey;
  label: string;
  href: string;
  count?: number;
  /** Word read after the count: "unread". */
  countLabel?: string;
  /** One line shown under the label on the More page. */
  description?: string;
}

export interface MemberNavGroup {
  label?: string;
  items: MemberNavEntry[];
}

const TOURS: MemberNavEntry = { key: "tours", label: "Tours", href: "/my/tours", description: "Your tour requests and their status" };
const DOCUMENTS: MemberNavEntry = { key: "documents", label: "Documents", href: "/my/documents", description: "Files you and your team share" };
const SOLD: MemberNavEntry = { key: "sold", label: "Sold near me", href: "/my/sold", description: "Recent sale prices" };
const SEARCH_HOMES: MemberNavEntry = { key: "search", label: "Search homes", href: "/search", description: "Browse homes for sale" };
const SAVED_HOMES: MemberNavEntry = { key: "saved", label: "Saved homes", href: "/my/saved", description: "Saved homes, saved searches and compare" };
const ACTIVITY: MemberNavEntry = { key: "seller-performance", label: "Listing activity", href: "/my/seller/performance", description: "Views, saves and tour requests" };
// The public request forms; signed-in requests are linked to the account.
const HOME_VALUE: MemberNavEntry = { key: "home-value", label: "Home value", href: "/sell", description: "See what your home could sell for" };
const PRE_SALE: MemberNavEntry = { key: "pre-sale", label: "Pre-sale projects", href: "/transform", description: "Repairs and updates before you list" };
const ASK: MemberNavEntry = { key: "assistant", label: "Ask Vabrato", href: "/my/assistant", description: "Ask about a term, a document or a home" };
const TODOS: MemberNavEntry = { key: "todos", label: "My to-dos", href: "/my/todos", description: "To-dos you added from Ask Vabrato" };
const DRAFTS: MemberNavEntry = { key: "drafts", label: "My drafts", href: "/my/drafts", description: "Drafts you saved" };
const FLYERS: MemberNavEntry = { key: "flyers", label: "My flyers", href: "/my/flyers", description: "Flyers for your listing" };
const ACCOUNT: MemberNavEntry = { key: "account", label: "Account and alerts", href: "/my/account", description: "Your details and alert emails" };

/** The assistant pages that are on for this member, in menu order. */
function assistantPages(role: MemberRole, opts: NavOpts): MemberNavEntry[] {
  return [...(opts.assistant ? [ASK] : []), ...(opts.todos ? [TODOS] : []), ...(opts.drafts ? [DRAFTS] : []), ...(opts.flyers && sells(role) ? [FLYERS] : [])];
}

/** Five primary items for the role, and the groups of the More page (nothing that is already primary). */
export function memberNav(role: MemberRole, opts: NavOpts = {}): { primary: MemberNavEntry[]; more: MemberNavGroup[] } {
  const messages: MemberNavEntry = { key: "messages", label: "Messages", href: "/my/messages", ...(opts.unreadMessages ? { count: opts.unreadMessages, countLabel: "unread" } : {}) };
  const more: MemberNavEntry = { key: "more", label: "More", href: "/my/more" };
  const documents: MemberNavEntry = { key: "documents", label: "Documents", href: "/my/documents" };
  const sold = opts.vow ? [SOLD] : [];
  const assistant: MemberNavGroup = { label: "Assistant", items: assistantPages(role, opts) };
  const account: MemberNavGroup = { label: "Account", items: [ACCOUNT] };

  let primary: MemberNavEntry[];
  let groups: MemberNavGroup[];
  if (role === "seller") {
    primary = [{ key: "seller", label: "My sale", href: "/my/seller" }, { key: "seller-performance", label: "Activity", href: "/my/seller/performance" }, documents, messages, more];
    groups = [{ label: "Your home", items: [HOME_VALUE, PRE_SALE] }, { label: "Explore", items: [SEARCH_HOMES] }, assistant, account];
  } else if (role === "buyer") {
    primary = [{ key: "buyer", label: "Home", href: "/my/buyer" }, { key: "search", label: "Search", href: "/search" }, { key: "saved", label: "Saved", href: "/my/saved" }, messages, more];
    groups = [{ label: "Your search", items: [TOURS, DOCUMENTS, ...sold] }, assistant, account];
  } else {
    primary = [{ key: "buyer", label: "Buying", href: "/my/buyer" }, { key: "seller", label: "Selling", href: "/my/seller" }, documents, messages, more];
    groups = [{ label: "Buying", items: [SEARCH_HOMES, SAVED_HOMES, TOURS, ...sold] }, { label: "Selling", items: [ACTIVITY, HOME_VALUE, PRE_SALE] }, assistant, account];
  }
  return { primary, more: groups.filter((g) => g.items.length > 0) };
}

// Which primary item is highlighted on each page. A page that is not a
// primary item highlights More; "alerts" highlights nothing because the bell
// in the top bar carries aria-current. A new PortalPage fails tsc here until
// it is placed for every role.
const TAB: Record<MemberRole, Record<PortalPage, MemberNavKey | null>> = {
  seller: { seller: "seller", "seller-performance": "seller-performance", documents: "documents", messages: "messages", alerts: null, buyer: "more", saved: "more", searches: "more", compare: "more", tours: "more", sold: "more", assistant: "more", todos: "more", drafts: "more", flyers: "more", account: "more", more: "more" },
  buyer: { buyer: "buyer", saved: "saved", searches: "saved", compare: "saved", messages: "messages", alerts: null, seller: "more", "seller-performance": "more", documents: "more", tours: "more", sold: "more", assistant: "more", todos: "more", drafts: "more", flyers: "more", account: "more", more: "more" },
  both: { buyer: "buyer", seller: "seller", documents: "documents", messages: "messages", alerts: null, saved: "more", searches: "more", compare: "more", tours: "more", sold: "more", "seller-performance": "more", assistant: "more", todos: "more", drafts: "more", flyers: "more", account: "more", more: "more" },
};

/** The primary item to highlight for a page; null for "alerts". */
export function memberTab(role: MemberRole, current: PortalPage): MemberNavKey | null {
  return TAB[role][current];
}

const SAVED_SECTION: MemberNavEntry[] = [
  { key: "saved", label: "Homes", href: "/my/saved" },
  { key: "searches", label: "Searches", href: "/my/searches" },
  { key: "compare", label: "Compare", href: "/my/compare" },
];

/** Section row for a page: [] when its section has fewer than two visible pages. */
export function memberSections(role: MemberRole, current: PortalPage, opts: NavOpts = {}): MemberNavEntry[] {
  if (buys(role) && SAVED_SECTION.some((s) => s.key === current)) return SAVED_SECTION;
  const assistant = assistantPages(role, opts).map(({ key, label, href }) => ({ key, label, href }));
  if (assistant.some((a) => a.key === current)) return assistant.length > 1 ? assistant : [];
  return [];
}

/** Name of the section a page belongs to, for the row's accessible name. */
export function memberSectionLabel(current: PortalPage): string {
  return SAVED_SECTION.some((s) => s.key === current) ? "Saved" : "Ask Vabrato";
}

/** Every href reachable from the bar, More and the section rows. */
export function memberHrefs(role: MemberRole, opts: NavOpts = {}): string[] {
  const { primary, more } = memberNav(role, opts);
  const sections = [...memberSections(role, "saved", opts), ...assistantPages(role, opts)];
  return [...new Set([...primary, ...more.flatMap((g) => g.items), ...sections].map((i) => i.href))];
}

// --- Before redesign stage 1 (removed once MemberShell renders the new frame) ---

export interface NavGroup {
  label?: string;
  items: { key: PortalPage | "search" | "home-value" | "pre-sale"; label: string; href: string; count?: number }[];
}

export function portalNav(role: MemberRole, opts: NavOpts = {}): NavGroup[] {
  const groups: NavGroup[] = [];
  if (buys(role)) {
    groups.push({
      label: role === "both" ? "Buying" : undefined,
      items: [
        { key: "buyer", label: "My home search", href: "/my/buyer" },
        { key: "saved", label: "Saved homes", href: "/my/saved" },
        { key: "searches", label: "Saved searches", href: "/my/searches" },
        { key: "compare", label: "Compare", href: "/my/compare" },
        { key: "tours", label: "Tours", href: "/my/tours" },
      ],
    });
  }
  if (sells(role)) {
    groups.push({
      label: role === "both" ? "Selling" : undefined,
      items: [
        { key: "seller", label: "My sale", href: "/my/seller" },
        { key: "seller-performance", label: "Listing activity", href: "/my/seller/performance" },
        // The public request forms; signed-in requests are linked to the account.
        { key: "home-value", label: "Home value", href: "/sell" },
        { key: "pre-sale", label: "Pre-sale projects", href: "/transform" },
      ],
    });
  }
  // Shared by buyers and sellers, listed once.
  groups.push({
    label: role === "both" ? "Your team" : undefined,
    items: [
      { key: "documents", label: "Documents", href: "/my/documents" },
      { key: "messages", label: "Messages", href: "/my/messages", ...(opts.unreadMessages ? { count: opts.unreadMessages } : {}) },
    ],
  });
  const assistant: NavGroup["items"] = [
    ...(opts.assistant ? [{ key: "assistant" as const, label: "Ask Vabrato", href: "/my/assistant" }] : []),
    ...(opts.todos ? [{ key: "todos" as const, label: "My to-dos", href: "/my/todos" }] : []),
    ...(opts.drafts ? [{ key: "drafts" as const, label: "My drafts", href: "/my/drafts" }] : []),
    ...(opts.flyers && sells(role) ? [{ key: "flyers" as const, label: "My flyers", href: "/my/flyers" }] : []),
  ];
  if (assistant.length) groups.push({ label: "Assistant", items: assistant });
  groups.push({
    label: "Explore",
    items: [{ key: "search", label: "Search homes", href: "/search" }, ...(opts.vow && buys(role) ? [{ key: "sold" as const, label: "Sold near me", href: "/my/sold" }] : [])],
  });
  groups.push({ label: "Account", items: [{ key: "account", label: "Account and alerts", href: "/my/account" }] });
  return groups;
}

/** Initials for the avatar: "Jordan Lee" → "JL"; falls back to the email. */
export function initials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const picked = parts.length >= 2 ? [parts[0]!, parts[parts.length - 1]!] : parts.length === 1 ? [parts[0]!] : [email];
  return picked
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
}
