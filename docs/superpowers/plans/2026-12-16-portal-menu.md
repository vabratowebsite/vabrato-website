# Portal and console menu (redesign stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the stacked sidebar with a five-item tab bar (phones), a top bar (members, `md`+) and an eight-row sidebar (console, `md`+), with a More page, section rows, the real logo, and loading and error screens, without losing any destination.

**Architecture:** New frame components in `packages/ui` (`AppShell`, `TabBar`, `TopNav`, `SideNav`, `SectionTabs`, `MoreList`). Each app gets a pure navigation model (which items, which is current, which sections) with tests, and its existing shell (`MemberShell`, `ConsoleShell`) renders the new frame from that model while keeping its props, so pages are not edited. A small client island shows the member tab bar on `/search` and `/listing/*`.

**Tech Stack:** Next.js 15 App Router, React 19 server components, Tailwind with the `@vabrato/ui` preset, Vitest, Testing Library (jsdom for `*.test.tsx` in `packages/ui`).

**Spec:** `docs/superpowers/specs/2026-12-16-portal-console-redesign-design.md`

## Global Constraints

- `pnpm typecheck`, `pnpm lint` and `pnpm test` pass before each PR is marked ready (CI runs all three).
- No new dependencies. Icons are added to `packages/ui/src/web/icons.tsx` in the existing style (24 px grid, `strokeWidth: 1.6`, `aria-hidden`).
- `MemberShell` and `ConsoleShell` keep their current props. No file under `apps/web/src/app/my/` or `apps/va/src/app/` is edited unless a task names it.
- The text of `WiringBanner` and of `BROKER_DISCLOSURE` does not change. The member footer (Equal Housing icon, broker disclosure, Privacy, Terms) stays on every `/my` page.
- No real MLS data, listing photos, addresses or client details in the diff. Test data is fictional (`example.test` addresses, "(sample)" addresses).
- WCAG 2.2 AA: link targets at least 44 by 44 CSS px; text contrast at least 4.5:1; usable at 320 px wide and at 200% text size; fixed bars never cover the focused element.
- The Ask Vabrato link shows only when `memberAiStatus().on.length > 0`.
- PR boundaries: PR 1 = Tasks 1 to 4, PR 2 = Tasks 5 to 8, PR 3 = Tasks 9 and 10, PR 4 = Task 11. Each PR is merged only after the owner's OK; merging `main` deploys production.

## Review Focus

- A `both` member with every flag on (the longest menu): exactly five primary items and no destination lost. Pinned in Task 5.
- A page that is not a primary item (`tours`, `account`, `sold`): More is current and exactly one item is current. Pinned in Task 5.
- `/my/alerts`: no primary item is current; the bell is. Pinned in Task 6.
- A count of 0 or `undefined` renders no badge and no "0 unread"; a count over 99 renders "99+". Pinned in Task 2.
- A deal detail page shows the deal's own tabs and no Deals section row, while `/deals` shows the row. Pinned in Task 10.

---

### Task 1: Icons, `BrandFan`, `Avatar`

**Files:**
- Modify: `packages/ui/src/web/icons.tsx`
- Create: `packages/ui/src/web/site/BrandFan.tsx`
- Create: `packages/ui/src/web/portal/Avatar.tsx` (move `Avatar` out of `PortalShell.tsx`; `PortalShell.tsx` re-exports it until Task 10)
- Modify: `packages/ui/src/web/index.ts`
- Test: `packages/ui/src/web/portal/avatar.test.tsx`

**Interfaces:**
- Produces: icons `HomeIcon`, `ActivityIcon`, `DocumentIcon`, `MessageIcon`, `MoreIcon`, `GridIcon`, `UserPlusIcon`, `UsersIcon`, `DocumentCheckIcon`, `TagIcon`, `ChartIcon`, `GlobeIcon`, `UserIcon`, `SignOutIcon`, `RollerIcon`, each `(p: IconProps) => JSX.Element`.
- Produces: `BrandFan({ className }: { className?: string })`, a decorative SVG (`aria-hidden`, `focusable="false"`) drawn with `currentColor`.
- Produces: `Avatar({ initials, label })` unchanged, and `AvatarLink({ initials, label, href, current, LinkComponent })`.

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandFan } from "../site/BrandFan";
import { HomeIcon, MoreIcon } from "../icons";
import { AvatarLink } from "./Avatar";

describe("AvatarLink", () => {
  it("is a link with a spoken name and a 44 px target", () => {
    render(<AvatarLink initials="JL" label="Account and alerts, signed in as Jordan Lee" href="/my/account" />);
    const link = screen.getByRole("link", { name: "Account and alerts, signed in as Jordan Lee" });
    expect(link).toHaveAttribute("href", "/my/account");
    expect(link.className).toMatch(/h-11/);
    expect(link.className).toMatch(/w-11/);
    expect(link).not.toHaveAttribute("aria-current");
  });
  it("marks the current page", () => {
    render(<AvatarLink initials="JL" label="Account" href="/my/account" current />);
    expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute("aria-current", "page");
  });
});

describe("decorative marks", () => {
  it("hides icons and the fan from assistive technology", () => {
    const { container } = render(<><HomeIcon /><MoreIcon /><BrandFan /></>);
    const svgs = [...container.querySelectorAll("svg")];
    expect(svgs).toHaveLength(3);
    for (const s of svgs) expect(s).toHaveAttribute("aria-hidden", "true");
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @vabrato/ui test -- avatar`
Expected: FAIL, cannot resolve `./Avatar` (and the new icon exports).

- [ ] **Step 3: Add the icons, `BrandFan` and `Avatar.tsx`; export them from `index.ts`**

Icons follow `base()` in `icons.tsx`. `BrandFan` is two mirrored groups of four arcs on a `0 0 240 56` viewBox, `fill="none"`, `stroke="currentColor"`.

- [ ] **Step 4: Run the test and the package suite**

Run: `pnpm --filter @vabrato/ui test`
Expected: PASS, including the existing `portal.test.tsx`.

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src/web
git commit -m "ui: nav icons, BrandFan, Avatar and AvatarLink"
```

### Task 2: `TabBar`, `TopNav`, `SideNav`, `SectionTabs`

**Files:**
- Create: `packages/ui/src/web/portal/nav.tsx`
- Modify: `packages/ui/src/web/index.ts`
- Test: `packages/ui/src/web/portal/nav.test.tsx`

**Interfaces:**
- Produces:

```ts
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
export interface AppNavGroup { label?: string; items: AppNavItem[] }
export type LinkLike = ElementType;
type NavProps = { items: AppNavItem[]; label: string; LinkComponent?: LinkLike };
export function TabBar(p: NavProps): JSX.Element;      // fixed bottom, `md:hidden`
export function TopNav(p: NavProps): JSX.Element;      // `hidden md:flex`, on white
export function SideNav(p: NavProps): JSX.Element;     // `hidden md:block`, on navy
export function SectionTabs(p: NavProps): JSX.Element | null; // null below two items
```

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SectionTabs, SideNav, TabBar, TopNav, type AppNavItem } from "./nav";

const items: AppNavItem[] = [
  { key: "buyer", label: "Home", href: "/my/buyer", current: true },
  { key: "search", label: "Search", href: "/search" },
  { key: "saved", label: "Saved", href: "/my/saved" },
  { key: "messages", label: "Messages", href: "/my/messages", count: 2, countLabel: "unread" },
  { key: "more", label: "More", href: "/my/more" },
];

describe.each([["TabBar", TabBar], ["TopNav", TopNav], ["SideNav", SideNav]] as const)("%s", (_name, Nav) => {
  it("is a named nav with one link per item and one current link", () => {
    render(<Nav items={items} label="Portal" />);
    const links = within(screen.getByRole("navigation", { name: "Portal" })).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/my/buyer", "/search", "/my/saved", "/my/messages", "/my/more"]);
    expect(links.filter((l) => l.getAttribute("aria-current") === "page").map((l) => l.textContent)).toEqual(["Home"]);
  });
  it("speaks a badge as a number and a word", () => {
    render(<Nav items={items} label="Portal" />);
    expect(screen.getByRole("link", { name: /Messages\s*2 unread/ })).toBeInTheDocument();
  });
  it("shows no badge for 0 or undefined and caps at 99+", () => {
    const { rerender } = render(<Nav items={[{ ...items[3]!, count: 0 }]} label="Portal" />);
    expect(screen.getByRole("link").textContent).toBe("Messages");
    rerender(<Nav items={[{ ...items[3]!, count: 140 }]} label="Portal" />);
    expect(screen.getByRole("link", { name: /Messages\s*99\+ unread/ })).toBeInTheDocument();
  });
  it("renders links through LinkComponent", () => {
    const L = (p: Record<string, unknown>) => <a data-via="link" {...p} />;
    render(<Nav items={items} label="Portal" LinkComponent={L} />);
    for (const l of screen.getAllByRole("link")) expect(l).toHaveAttribute("data-via", "link");
  });
});

describe("TabBar", () => {
  it("gives every link a 44 px target", () => {
    render(<TabBar items={items} label="Portal" />);
    for (const l of screen.getAllByRole("link")) expect(l.className).toMatch(/min-h-\[(4[4-9]|[5-9]\d)px\]/);
  });
});

describe("SectionTabs", () => {
  it("renders nothing for fewer than two items", () => {
    const { container } = render(<SectionTabs items={items.slice(0, 1)} label="Saved" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("renders a named nav for two or more", () => {
    render(<SectionTabs items={items.slice(0, 3)} label="Saved" />);
    expect(within(screen.getByRole("navigation", { name: "Saved" })).getAllByRole("link")).toHaveLength(3);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @vabrato/ui test -- nav.test`
Expected: FAIL, cannot resolve `./nav`.

- [ ] **Step 3: Implement the four components in `nav.tsx`**

One private `Badge` and one private `NavLink` shared by all four. Current item: `aria-current="page"`, navy bold text and a gold bar (top border on `TabBar`, bottom border on `TopNav` and `SectionTabs`, left border on `SideNav`). `TabBar` adds `pb-[env(safe-area-inset-bottom)]`. `SectionTabs` scrolls sideways (`overflow-x-auto`, `whitespace-nowrap`).

- [ ] **Step 4: Run the tests**

Run: `pnpm --filter @vabrato/ui test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src/web
git commit -m "ui: TabBar, TopNav, SideNav and SectionTabs"
```

### Task 3: `MoreList`

**Files:**
- Create: `packages/ui/src/web/portal/MoreList.tsx`
- Modify: `packages/ui/src/web/index.ts`
- Test: `packages/ui/src/web/portal/more-list.test.tsx`

**Interfaces:**
- Consumes: `AppNavGroup`, `LinkLike` from `./nav`.
- Produces: `MoreList({ groups, LinkComponent }: { groups: AppNavGroup[]; LinkComponent?: LinkLike })`.

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MoreList } from "./MoreList";

const groups = [
  { label: "Your home", items: [{ key: "home-value", label: "Home value", href: "/sell", description: "See what your home could sell for" }] },
  { items: [{ key: "account", label: "Account and alerts", href: "/my/account", description: "Email, phone and notifications" }] },
];

describe("MoreList", () => {
  it("renders each group as a labelled list and each row as a link with its description", () => {
    render(<MoreList groups={groups} />);
    const group = screen.getByRole("group", { name: "Your home" });
    expect(within(group).getByRole("link", { name: /Home value\s*See what your home could sell for/ })).toHaveAttribute("href", "/sell");
    expect(screen.getAllByRole("list")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Account and alerts/ }).className).toMatch(/min-h-\[(4[4-9]|[5-9]\d)px\]/);
  });
  it("skips empty groups", () => {
    render(<MoreList groups={[{ label: "Assistant", items: [] }, groups[1]!]} />);
    expect(screen.queryByText("Assistant")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @vabrato/ui test -- more-list`
Expected: FAIL, cannot resolve `./MoreList`.

- [ ] **Step 3: Implement `MoreList`**

Each group is a `section role="group"` named by its heading (`aria-labelledby`); an unlabelled group is a plain `ul`. Rows: icon in a `navy-50` circle, label, description in `text-muted`, `ChevronRightIcon`.

- [ ] **Step 4: Run the tests**

Run: `pnpm --filter @vabrato/ui test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src/web
git commit -m "ui: MoreList"
```

### Task 4: `AppShell` and the style guide

**Files:**
- Create: `packages/ui/src/web/portal/AppShell.tsx`
- Modify: `packages/ui/src/web/index.ts`
- Modify: `apps/web/src/app/styleguide/page.tsx` (the "Portal" example renders `AppShell embedded` in both variants)
- Modify: `docs/mockups/README.md` (one note: the sidebar frame in 05, 06 and 07 is replaced by the redesign spec; the page layouts inside it remain the reference until stages 2 to 4)
- Test: `packages/ui/src/web/portal/app-shell.test.tsx`

**Interfaces:**
- Consumes: `TabBar`, `TopNav`, `SideNav`, `SectionTabs`, `AppNavItem`, `LinkLike`; `Logo`.
- Produces:

```ts
export interface AppShellProps {
  /** md+ layout: "top" for members, "side" for the console. */
  variant: "top" | "side";
  navLabel: string;
  primary: AppNavItem[];
  /** md+ items; defaults to `primary`. The console passes its eight rows. */
  desktop?: AppNavItem[];
  sections?: AppNavItem[];
  sectionsLabel?: string;
  eyebrow?: string;
  title: string;
  topRight?: ReactNode;
  /** Signed-in box at the foot of the sidebar; variant "side" only. */
  sideFooter?: ReactNode;
  homeHref: string;
  logoSrc?: string;
  LinkComponent?: LinkLike;
  /** Style guide: no `main`, title as `h2`, no fixed positioning. */
  embedded?: boolean;
  children: ReactNode;
}
export function AppShell(props: AppShellProps): JSX.Element;
```

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppShell } from "./AppShell";

const primary = [
  { key: "seller", label: "My sale", href: "/my/seller", current: true },
  { key: "more", label: "More", href: "/my/more" },
];
const base = { navLabel: "Portal", primary, title: "14 days to closing", homeHref: "/my/seller" } as const;

describe("AppShell", () => {
  it("renders the title as the only h1 inside main's column, with the eyebrow", () => {
    render(<AppShell {...base} variant="top" eyebrow="Seller portal · 88 Hillcrest Dr (sample)">body</AppShell>);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["14 days to closing"]);
    expect(screen.getByText("Seller portal · 88 Hillcrest Dr (sample)")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("body");
  });
  it("links the logo to the person's home", () => {
    render(<AppShell {...base} variant="top">body</AppShell>);
    expect(screen.getByRole("link", { name: "Vabrato Real Estate Services, home" })).toHaveAttribute("href", "/my/seller");
  });
  it("renders the phone bar and the desktop nav from the same items by default", () => {
    render(<AppShell {...base} variant="top">body</AppShell>);
    const navs = screen.getAllByRole("navigation", { name: "Portal" });
    expect(navs).toHaveLength(2);
    for (const n of navs) expect(within(n).getAllByRole("link").map((l) => l.textContent)).toEqual(["My sale", "More"]);
  });
  it("uses `desktop` for the sidebar and shows the side footer only in the side variant", () => {
    const desktop = [...primary, { key: "members", label: "Members", href: "/members" }];
    const { rerender } = render(<AppShell {...base} variant="side" desktop={desktop} sideFooter={<p>Signed in as Mark</p>}>body</AppShell>);
    expect(screen.getByText("Signed in as Mark")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Members" })).toHaveLength(1);
    rerender(<AppShell {...base} variant="top" sideFooter={<p>Signed in as Mark</p>}>body</AppShell>);
    expect(screen.queryByText("Signed in as Mark")).not.toBeInTheDocument();
  });
  it("renders the section row only when given two or more sections", () => {
    const sections = [{ key: "saved", label: "Homes", href: "/my/saved", current: true }, { key: "searches", label: "Searches", href: "/my/searches" }];
    render(<AppShell {...base} variant="top" sections={sections} sectionsLabel="Saved">body</AppShell>);
    expect(within(screen.getByRole("navigation", { name: "Saved" })).getAllByRole("link")).toHaveLength(2);
  });
  it("leaves room for the fixed bar below md", () => {
    const { container } = render(<AppShell {...base} variant="top">body</AppShell>);
    expect(container.firstElementChild?.className).toMatch(/pb-\[calc\(64px\+env\(safe-area-inset-bottom\)\)\]/);
    expect(container.firstElementChild?.className).toMatch(/md:pb-0/);
  });
  it("embedded: no main landmark and the title is an h2", () => {
    render(<AppShell {...base} variant="top" embedded>body</AppShell>);
    expect(screen.queryByRole("main")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "14 days to closing" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @vabrato/ui test -- app-shell`
Expected: FAIL, cannot resolve `./AppShell`.

- [ ] **Step 3: Implement `AppShell`**

Order in the DOM: top bar (`header`, sticky, white, logo link then `TopNav` in the `top` variant then `topRight`), sidebar (`aside`, `side` variant only, `SideNav` and `sideFooter`), page header (eyebrow and title), `SectionTabs`, `main`, `TabBar`. The logo link's accessible name is "Vabrato Real Estate Services, home".

- [ ] **Step 4: Switch the style guide example, then run everything**

Run: `pnpm --filter @vabrato/ui test && pnpm typecheck && pnpm lint`
Expected: PASS, no type or lint errors.

- [ ] **Step 5: Commit, open PR 1**

```bash
git add packages/ui/src/web apps/web/src/app/styleguide/page.tsx docs/mockups/README.md
git commit -m "ui: AppShell frame (tab bar, top bar, sidebar, section row)"
```

PR 1 changes no live screen: only `/styleguide` uses the new frame.

### Task 5: Member navigation model

**Files:**
- Modify: `apps/web/src/member/nav.ts` (add the model; delete `portalNav` in Task 6)
- Create: `apps/web/src/member/nav.test.ts` (the `portal nav` tests move here from `join.test.ts`)
- Modify: `apps/web/src/member/join.test.ts` (remove the moved block)

**Interfaces:**
- Produces:

```ts
export type PortalPage = /* today's union */ | "more";
export type MemberNavKey = PortalPage | "search" | "home-value" | "pre-sale";
export interface NavOpts { vow?: boolean; unreadMessages?: number; assistant?: boolean; todos?: boolean; drafts?: boolean; flyers?: boolean }
export interface MemberNavEntry { key: MemberNavKey; label: string; href: string; count?: number; countLabel?: string; description?: string }
export interface MemberNavGroup { label?: string; items: MemberNavEntry[] }
export function memberNav(role: MemberRole, opts?: NavOpts): { primary: MemberNavEntry[]; more: MemberNavGroup[] };
/** The primary item to highlight for a page; null for "alerts". */
export function memberTab(role: MemberRole, current: PortalPage): MemberNavKey | null;
/** Section row for a page: [] when its section has fewer than two visible pages. */
export function memberSections(role: MemberRole, current: PortalPage, opts?: NavOpts): MemberNavEntry[];
/** Every href reachable from the bar, More and the section rows. */
export function memberHrefs(role: MemberRole, opts?: NavOpts): string[];
```

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import { memberHrefs, memberNav, memberSections, memberTab } from "./nav";

const ALL = { vow: true, assistant: true, todos: true, drafts: true, flyers: true } as const;
const labels = (r: Parameters<typeof memberNav>[0]) => memberNav(r).primary.map((i) => `${i.label} ${i.href}`);

describe("member primary items", () => {
  it("gives each role exactly five", () => {
    expect(labels("seller")).toEqual(["My sale /my/seller", "Activity /my/seller/performance", "Documents /my/documents", "Messages /my/messages", "More /my/more"]);
    expect(labels("buyer")).toEqual(["Home /my/buyer", "Search /search", "Saved /my/saved", "Messages /my/messages", "More /my/more"]);
    expect(labels("both")).toEqual(["Buying /my/buyer", "Selling /my/seller", "Documents /my/documents", "Messages /my/messages", "More /my/more"]);
    expect(memberNav("both", ALL).primary).toHaveLength(5);
  });
  it("badges unread messages with the word unread", () => {
    const m = memberNav("buyer", { unreadMessages: 2 }).primary.find((i) => i.key === "messages");
    expect(m).toMatchObject({ count: 2, countLabel: "unread" });
    expect(memberNav("buyer").primary.find((i) => i.key === "messages")).not.toHaveProperty("count");
  });
});

describe("nothing is lost", () => {
  // Today's menu, every flag on (portalNav before this change).
  const TODAY = {
    buyer: ["/my/buyer", "/my/saved", "/my/searches", "/my/compare", "/my/tours", "/my/documents", "/my/messages", "/my/assistant", "/my/todos", "/my/drafts", "/search", "/my/sold", "/my/account"],
    seller: ["/my/seller", "/my/seller/performance", "/sell", "/transform", "/my/documents", "/my/messages", "/my/assistant", "/my/todos", "/my/drafts", "/my/flyers", "/search", "/my/account"],
    both: ["/my/buyer", "/my/saved", "/my/searches", "/my/compare", "/my/tours", "/my/seller", "/my/seller/performance", "/sell", "/transform", "/my/documents", "/my/messages", "/my/assistant", "/my/todos", "/my/drafts", "/my/flyers", "/search", "/my/sold", "/my/account"],
  } as const;
  it.each(["buyer", "seller", "both"] as const)("%s reaches every destination of today's menu", (role) => {
    const now = new Set(memberHrefs(role, ALL));
    expect(TODAY[role].filter((h) => !now.has(h))).toEqual([]);
  });
  it("keeps the flag rules", () => {
    for (const role of ["buyer", "seller", "both"] as const) expect(memberHrefs(role)).not.toContain("/my/assistant");
    expect(memberHrefs("seller", { vow: true })).not.toContain("/my/sold");
    expect(memberHrefs("buyer", { vow: true })).toContain("/my/sold");
    expect(memberHrefs("buyer", { assistant: true, flyers: true })).not.toContain("/my/flyers");
    expect(memberHrefs("seller", { flyers: true })).toContain("/my/flyers");
  });
  it("lists nothing on More that is already a primary item", () => {
    for (const role of ["buyer", "seller", "both"] as const) {
      const { primary, more } = memberNav(role, ALL);
      const p = new Set(primary.map((i) => i.href));
      expect(more.flatMap((g) => g.items).filter((i) => p.has(i.href))).toEqual([]);
    }
  });
});

describe("the current primary item", () => {
  it.each([
    ["seller", "seller", "seller"], ["seller", "seller-performance", "seller-performance"], ["seller", "account", "more"], ["seller", "flyers", "more"],
    ["buyer", "buyer", "buyer"], ["buyer", "searches", "saved"], ["buyer", "compare", "saved"], ["buyer", "tours", "more"], ["buyer", "sold", "more"], ["buyer", "documents", "more"],
    ["both", "buyer", "buyer"], ["both", "seller", "seller"], ["both", "saved", "more"], ["both", "seller-performance", "more"], ["both", "more", "more"],
  ] as const)("%s on %s highlights %s", (role, page, tab) => {
    expect(memberTab(role, page)).toBe(tab);
    expect(memberNav(role, ALL).primary.filter((i) => i.key === tab)).toHaveLength(1);
  });
  it("highlights nothing on the alerts page", () => {
    expect(memberTab("buyer", "alerts")).toBeNull();
  });
});

describe("section rows", () => {
  it("groups Saved for buyers", () => {
    expect(memberSections("buyer", "compare").map((i) => i.href)).toEqual(["/my/saved", "/my/searches", "/my/compare"]);
    expect(memberSections("both", "saved")).toHaveLength(3);
  });
  it("groups the assistant pages that are on, and needs two of them", () => {
    expect(memberSections("seller", "todos", ALL).map((i) => i.href)).toEqual(["/my/assistant", "/my/todos", "/my/drafts", "/my/flyers"]);
    expect(memberSections("buyer", "assistant", ALL).map((i) => i.href)).toEqual(["/my/assistant", "/my/todos", "/my/drafts"]);
    expect(memberSections("buyer", "assistant", { assistant: true })).toEqual([]);
  });
  it("has no row elsewhere", () => {
    expect(memberSections("seller", "seller", ALL)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @vabrato/web test -- member/nav`
Expected: FAIL, `memberNav` is not exported.

- [ ] **Step 3: Implement the model in `nav.ts`**

`memberTab` is driven by one `Record<MemberRole, Record<PortalPage, MemberNavKey | null>>` so a new page key fails `tsc` until it is placed. More groups and their one-line descriptions are in the spec ("More"). Keep `portalNav` and `initials` for now.

- [ ] **Step 4: Run the app's tests**

Run: `pnpm --filter @vabrato/web test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/member
git commit -m "portal: navigation model with five primary items, More and sections"
```

### Task 6: `MemberShell` on the new frame

**Files:**
- Create: `apps/web/src/member/frame.ts`, `apps/web/src/member/frame.test.ts`
- Create: `apps/web/src/member/nav-data.ts` (the shell's queries, wrapped in React `cache`)
- Create: `apps/web/src/member/nav-icons.tsx` (`MemberNavKey` to icon)
- Modify: `apps/web/src/member/components/MemberShell.tsx`
- Modify: `apps/web/src/member/nav.ts` (delete `portalNav`)

**Interfaces:**
- Consumes: Task 5's model; `AppShell`, `AvatarLink`, `SparkleIcon`, `BellIcon` from `@vabrato/ui/web`; `homeFor`, `buys` from `./roles`.
- Produces:

```ts
export interface MemberFrameInput { role: MemberRole; current: PortalPage; opts: NavOpts; unseenAlerts: number; name: string; email: string }
type Marked = MemberNavEntry & { current: boolean };
export interface MemberFrame {
  primary: Marked[];
  sections: Marked[];
  homeHref: string;
  askVabrato: { href: "/my/assistant"; current: boolean } | null;
  bell: { href: "/my/alerts"; unseen: number; current: boolean } | null;
  avatar: { href: "/my/account"; initials: string; label: string; current: boolean };
}
export function memberFrame(input: MemberFrameInput): MemberFrame;
// nav-data.ts
export const memberNavData: (member: Member, role: MemberRole) => Promise<{ opts: NavOpts; unseenAlerts: number; agent: AgentCard | null; aiTestMode: boolean }>;
```

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import { memberFrame } from "./frame";

const base = { opts: {}, unseenAlerts: 0, name: "Jordan Lee", email: "jordan@example.test" } as const;

describe("memberFrame", () => {
  it("marks the Saved item and the Searches section on /my/searches", () => {
    const f = memberFrame({ ...base, role: "buyer", current: "searches" });
    expect(f.primary.filter((i) => i.current).map((i) => i.key)).toEqual(["saved"]);
    expect(f.sections.filter((i) => i.current).map((i) => i.href)).toEqual(["/my/searches"]);
    expect(f.homeHref).toBe("/my/buyer");
  });
  it("on the alerts page no primary item is current and the bell is", () => {
    const f = memberFrame({ ...base, role: "buyer", current: "alerts", unseenAlerts: 3 });
    expect(f.primary.some((i) => i.current)).toBe(false);
    expect(f.bell).toEqual({ href: "/my/alerts", unseen: 3, current: true });
  });
  it("gives sellers no bell and sends them home to My sale", () => {
    const f = memberFrame({ ...base, role: "seller", current: "seller" });
    expect(f.bell).toBeNull();
    expect(f.homeHref).toBe("/my/seller");
  });
  it("shows Ask Vabrato only while the assistant is on", () => {
    expect(memberFrame({ ...base, role: "buyer", current: "buyer" }).askVabrato).toBeNull();
    expect(memberFrame({ ...base, role: "buyer", current: "assistant", opts: { assistant: true } }).askVabrato).toEqual({ href: "/my/assistant", current: true });
  });
  it("names the avatar link and falls back to the email", () => {
    expect(memberFrame({ ...base, role: "buyer", current: "account" }).avatar).toEqual({ href: "/my/account", initials: "JL", label: "Account and alerts, signed in as Jordan Lee", current: true });
    expect(memberFrame({ ...base, name: "", role: "buyer", current: "buyer" }).avatar.label).toBe("Account and alerts, signed in as jordan@example.test");
  });
  it("clears the unread badge while Messages is open", () => {
    const f = memberFrame({ ...base, role: "seller", current: "messages", opts: { unreadMessages: 4 } });
    expect(f.primary.find((i) => i.key === "messages")).not.toHaveProperty("count");
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @vabrato/web test -- member/frame`
Expected: FAIL, cannot resolve `./frame`.

- [ ] **Step 3: Implement `memberFrame`, `memberNavData` and `nav-icons.tsx`**

`memberNavData` holds the eight queries `MemberShell` runs today, unchanged, and returns `opts` exactly as the `portalNav(...)` call builds them now.

- [ ] **Step 4: Rewrite the body of `MemberShell`**

Same props. Render `AppShell variant="top" navLabel="Portal" logoSrc="/brand/vabrato-logo.png" LinkComponent={Link}` from `memberFrame`. `topRight`: the page's own `topRight`, the Ask Vabrato link (`SparkleIcon`, visible label "Ask" below `sm` and "Ask Vabrato" from `sm`, `aria-label="Ask Vabrato"`), the bell markup as today, `AvatarLink`. Keep the skip link, the `#main` wrapper, the AI test-mode note, `MemberQueryProvider` and the legal footer. The agent card moves from the sidebar into the footer, above the legal lines, on white. Delete `portalNav`.

- [ ] **Step 5: Run every check**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS. `tsc` proves every page still passes valid props.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/member
git commit -m "portal: MemberShell renders the five-item frame; real logo; avatar opens Account"
```

### Task 7: The More page

**Files:**
- Create: `apps/web/src/app/my/more/page.tsx`
- Test: one new case in `apps/web/src/__tests__/guards.test.ts` (it already defines `SRC`); the menu content is covered by Task 5

**Interfaces:**
- Consumes: `memberNavData`, `memberNav(...).more`, `MoreList`, `signOutAction` from `../actions`, `SubmitButton`.

- [ ] **Step 1: Write the failing guard test**

```ts
it("the More page keeps Sign out and is not a place for new data", () => {
  const src = readFileSync(join(SRC, "app/my/more/page.tsx"), "utf8");
  expect(src).toMatch(/signOutAction/);
  expect(src).toMatch(/current="more"/);
  expect(src).not.toMatch(/\.from\(/);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @vabrato/web test -- guards`
Expected: FAIL, ENOENT for `my/more/page.tsx`.

- [ ] **Step 3: Write the page**

`requirePortalMember("/my/more")`, then `MemberShell current="more" eyebrow="Menu" title="More"` around `MoreList` (groups mapped with `nav-icons`) and the sign-out form. No queries of its own.

- [ ] **Step 4: Run every check**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/my/more apps/web/src/__tests__/guards.test.ts
git commit -m "portal: More page"
```

### Task 8: Loading, error, safe area

**Files:**
- Create: `apps/web/src/app/my/loading.tsx`, `apps/web/src/app/my/error.tsx`
- Modify: `apps/web/src/app/layout.tsx` (export `viewport` with `viewportFit: "cover"`)
- Modify: `apps/web/src/app/globals.css` (`html { scroll-padding-top: 72px; scroll-padding-bottom: 80px; }`)
- Test: `apps/web/src/__tests__/guards.test.ts`

- [ ] **Step 1: Write the failing guard test**

```ts
it("the portal has a loading screen and an error screen that leak nothing", () => {
  const loading = readFileSync(join(SRC, "app/my/loading.tsx"), "utf8");
  const error = readFileSync(join(SRC, "app/my/error.tsx"), "utf8");
  expect(loading).toMatch(/aria-busy/);
  expect(loading).not.toMatch(/supabase|requirePortalMember/);
  expect(error).toMatch(/^"use client"/);
  expect(error).not.toMatch(/error\.(message|stack|digest)/);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @vabrato/web test -- guards`
Expected: FAIL, ENOENT for `my/loading.tsx`.

- [ ] **Step 3: Write the two files and the layout and CSS changes**

`loading.tsx`: the frame's bars with the logo and five grey placeholders, grey blocks for content, `aria-busy="true"`, and a visually hidden "Loading". `error.tsx`: "Something went wrong on this page", a "Try again" button calling `reset`, and a link to `/my`.

- [ ] **Step 4: Run every check, then the manual checks for PR 2**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

Manual, on a local run with fictional data, at 320, 390 and 1440 px: seller home, buyer home, a `both` member, More, Saved and its sections, Messages, Documents, the sold-home page. Keyboard: Tab from the skip link through the top bar, the page and the tab bar; the focused element is never under a bar. Text at 200%: the bar grows and nothing is clipped. Save before-and-after screenshots under `docs/screenshots/redesign-1/`.

- [ ] **Step 5: Commit, open PR 2**

```bash
git add apps/web/src/app
git commit -m "portal: loading and error screens; safe-area viewport"
```

### Task 9: Console navigation model

**Files:**
- Modify: `apps/va/src/lib/nav.ts`, `apps/va/src/lib/nav.test.ts`

**Interfaces:**
- Produces:

```ts
export type ConsolePage = /* today's union */ | "more";
export type ConsoleSection = "listings" | "deals" | "reports" | "website";
export interface ConsoleEntry { key: ConsolePage | `${ConsoleSection}-section`; label: string; href: string; current: boolean; count?: number; countLabel?: string; description?: string }
export function consoleMenu(current: ConsolePage | null, counts?: { unreadMessages?: number; newLeads?: number }): {
  tabs: ConsoleEntry[];                              // five, below md
  side: ConsoleEntry[];                              // eight, md+
  more: { label?: string; items: ConsoleEntry[] }[];
  sections: ConsoleEntry[];                          // [] when the page has no section row
};
export function consoleHrefs(): string[];
```

- [ ] **Step 1: Replace the first test of `nav.test.ts` with these (keep the badge and `signedInAs` tests, pointed at `consoleMenu(...).side`)**

```ts
const TODAY = ["/", "/leads", "/members", "/messages", "/listings", "/open-houses", "/mls", "/assistant", "/content", "/featured", "/reports", "/stats", "/cmas", "/presentations", "/deals", "/vendors", "/profile", "/settings"];

describe("console menu", () => {
  it("has five tabs and eight sidebar rows", () => {
    const m = consoleMenu("today");
    expect(m.tabs.map((i) => `${i.label} ${i.href}`)).toEqual(["Today /", "Leads /leads", "Deals /deals", "Messages /messages", "More /more"]);
    expect(m.side.map((i) => `${i.label} ${i.href}`)).toEqual(["Today /", "Leads /leads", "Members /members", "Messages /messages", "Listings /listings", "Deals /deals", "Reports /reports", "Website /content"]);
  });
  it("loses no destination of today's menu", () => {
    const now = new Set(consoleHrefs());
    expect(TODAY.filter((h) => !now.has(h))).toEqual([]);
  });
  it.each([
    ["today", "today", "today"], ["vendors", "deals", "deals-section"], ["members", "more", "members"],
    ["mls", "more", "listings-section"], ["stats", "more", "reports-section"], ["featured", "more", "website-section"],
  ] as const)("on %s the tab is %s and the sidebar row is %s", (page, tab, row) => {
    const m = consoleMenu(page);
    expect(m.tabs.filter((i) => i.current).map((i) => i.key)).toEqual([tab]);
    expect(m.side.filter((i) => i.current).map((i) => i.key)).toEqual([row]);
  });
  it("highlights no sidebar row on Assistant, My profile, Settings or More", () => {
    for (const p of ["assistant", "profile", "settings", "more"] as const) expect(consoleMenu(p).side.some((i) => i.current)).toBe(false);
  });
  it("gives each section its pages and marks the current one", () => {
    expect(consoleMenu("stats").sections.map((i) => `${i.label}${i.current ? "*" : ""}`)).toEqual(["Seller reports", "Market stats*", "CMAs", "Presentations"]);
    expect(consoleMenu("open-houses").sections.map((i) => i.href)).toEqual(["/listings", "/open-houses", "/mls"]);
    expect(consoleMenu("vendors").sections.map((i) => i.href)).toEqual(["/deals", "/vendors"]);
    expect(consoleMenu("featured").sections.map((i) => i.href)).toEqual(["/content", "/featured"]);
    expect(consoleMenu("leads").sections).toEqual([]);
  });
  it("lists on More only what the tabs do not reach", () => {
    const m = consoleMenu("more");
    const tabs = new Set(m.tabs.map((i) => i.href));
    expect(m.more.flatMap((g) => g.items).filter((i) => tabs.has(i.href))).toEqual([]);
    expect(m.more.flatMap((g) => g.items).map((i) => i.href)).toEqual(expect.arrayContaining(["/members", "/assistant", "/profile", "/settings"]));
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @vabrato/va test -- lib/nav`
Expected: FAIL, `consoleMenu` is not exported.

- [ ] **Step 3: Implement `consoleMenu` and `consoleHrefs`; keep `consoleNav` until Task 10**

Section membership is one constant: listings = listings, open-houses, mls; deals = deals, vendors; reports = reports, stats, cmas, presentations; website = content, featured.

- [ ] **Step 4: Run the app's tests**

Run: `pnpm --filter @vabrato/va test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/va/src/lib/nav.ts apps/va/src/lib/nav.test.ts
git commit -m "console: menu model with five tabs, eight sidebar rows, More and sections"
```

### Task 10: `ConsoleShell` on the new frame

**Files:**
- Modify: `apps/va/src/components/console-shell.tsx` (new optional prop `sections?: boolean`, default `true`)
- Modify: `apps/va/src/components/deal-shell.tsx` (passes `sections={false}`)
- Create: `apps/va/src/lib/nav-icons.tsx`, `apps/va/src/app/more/page.tsx`, `apps/va/src/app/loading.tsx`, `apps/va/src/app/error.tsx`
- Create: `apps/va/public/brand/vabrato-logo.png` (copy of `apps/web/public/brand/vabrato-logo.png`)
- Modify: `apps/va/src/app/layout.tsx` (`viewport`), `apps/va/src/app/globals.css` (scroll padding)
- Modify: `apps/va/src/lib/nav.ts` (delete `consoleNav`)
- Delete: `packages/ui/src/web/portal/PortalShell.tsx` and its export
- Test: `apps/va/src/components/shell.guard.test.ts`

- [ ] **Step 1: Write the failing guard test**

```ts
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(SRC, p), "utf8");

describe("console frame", () => {
  it("a deal page turns the section row off; the shell shows it by default", () => {
    expect(read("components/deal-shell.tsx")).toMatch(/sections=\{false\}/);
    expect(read("components/console-shell.tsx")).toMatch(/sections = true/);
  });
  it("keeps sign-out, the sync warning and the AI test-mode note", () => {
    const shell = read("components/console-shell.tsx");
    for (const needle of ["signOutAction", "The MLS sync is failing or late", "AI test mode", "Skip to content"]) expect(shell).toContain(needle);
  });
  it("has More, loading and error screens that read no data", () => {
    expect(read("app/more/page.tsx")).toMatch(/current="more"/);
    expect(read("app/loading.tsx")).not.toMatch(/supabase/);
    expect(read("app/error.tsx")).not.toMatch(/error\.(message|stack|digest)/);
  });
  it("PortalShell is gone", () => {
    expect(existsSync(join(SRC, "../../../packages/ui/src/web/portal/PortalShell.tsx"))).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @vabrato/va test -- shell.guard`
Expected: FAIL on the first assertion.

- [ ] **Step 3: Rewrite the body of `ConsoleShell`; add the pages and files above**

`AppShell variant="side" navLabel="Console" logoSrc="/brand/vabrato-logo.png" LinkComponent={Link}`, `primary` from `tabs`, `desktop` from `side`, `sections` from `sections` unless the prop is `false`. `topRight`: the page's own, an "Assistant" link (`SparkleIcon`), `NotificationBell`, `AvatarLink` to `/profile`. `sideFooter`: today's signed-in box plus links to My profile and Settings. `/more`: `MoreList` and the sign-out form.

- [ ] **Step 4: Run every check, then the manual checks for PR 3**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

Manual, on a local run with fictional data, at 320, 390 and 1440 px, signed in as admin, agent and VA: Today, Leads, a lead, Deals, a deal and each of its tabs, Messages, More, each section page, Settings. Same keyboard and 200% checks as Task 8. Screenshots under `docs/screenshots/redesign-1/`.

- [ ] **Step 5: Commit, open PR 3**

```bash
git add apps/va packages/ui/src/web
git commit -m "console: ConsoleShell renders the new frame; More page; real logo; PortalShell removed"
```

### Task 11: The member tab bar on `/search` and `/listing/*`

**Files:**
- Create: `apps/web/src/app/api/my/nav/route.ts`, `apps/web/src/app/api/my/nav/route.test.ts`
- Create: `apps/web/src/member/public-tabs.ts`, `apps/web/src/member/public-tabs.test.ts`
- Create: `apps/web/src/member/components/MemberTabBar.tsx` (client)
- Modify: `apps/web/src/components/SiteChrome.tsx` (render `<MemberTabBar />` after `<LiveFooter />`)

**Interfaces:**
- Consumes: `getMember`, `isMemberRole`, `NO_STORE`, `json`, `unauthorized`; `memberNav`; `useSignedIn`; `TabBar`.
- Produces:

```ts
// GET /api/my/nav: 401 {error:"signed_out"}; staff or not onboarded: 200 {role:null}; member: 200 {role, unreadMessages}
export async function GET(): Promise<Response>;
// null unless pathname is "/search" or starts with "/listing/"
export function publicTabs(pathname: string, nav: { role: MemberRole; unreadMessages: number }): (MemberNavEntry & { current: boolean })[] | null;
```

- [ ] **Step 1: Write the failing tests**

```ts
// public-tabs.test.ts
import { describe, expect, it } from "vitest";
import { publicTabs } from "./public-tabs";

describe("publicTabs", () => {
  it("shows a buyer's bar on search and listing pages with Search current", () => {
    for (const p of ["/search", "/listing/FX-001"]) {
      const t = publicTabs(p, { role: "buyer", unreadMessages: 1 });
      expect(t?.map((i) => i.label)).toEqual(["Home", "Search", "Saved", "Messages", "More"]);
      expect(t?.filter((i) => i.current).map((i) => i.key)).toEqual(["search"]);
    }
  });
  it("highlights More for a seller, whose Search lives there", () => {
    expect(publicTabs("/search", { role: "seller", unreadMessages: 0 })?.filter((i) => i.current).map((i) => i.key)).toEqual(["more"]);
  });
  it("shows nothing on other public pages", () => {
    for (const p of ["/", "/about", "/searching", "/listing"]) expect(publicTabs(p, { role: "buyer", unreadMessages: 0 })).toBeNull();
  });
});
```

```ts
// route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const getMember = vi.fn();
vi.mock("@/member/session", () => ({ getMember: () => getMember() }));
const { GET } = await import("./route");

const member = (role: string, onboarded = true, unread = 0) => ({
  profile: { id: "u1", role, onboarded_at: onboarded ? "2026-01-01" : null },
  supabase: { from: () => ({ select: () => ({ eq: () => ({ neq: () => ({ is: () => Promise.resolve({ count: unread }) }) }) }) }) },
});

describe("GET /api/my/nav", () => {
  beforeEach(() => getMember.mockReset());
  it("refuses a signed-out caller and is never cached", async () => {
    getMember.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("returns the role and the unread count for a member", async () => {
    getMember.mockResolvedValue(member("buyer", true, 2));
    const res = await GET();
    expect(await res.json()).toEqual({ role: "buyer", unreadMessages: 2 });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("returns no role for staff and for a member who has not finished joining", async () => {
    getMember.mockResolvedValue(member("agent"));
    expect(await (await GET()).json()).toEqual({ role: null });
    getMember.mockResolvedValue(member("buyer", false));
    expect(await (await GET()).json()).toEqual({ role: null });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @vabrato/web test -- public-tabs api/my/nav`
Expected: FAIL, cannot resolve `./public-tabs` and `./route`.

- [ ] **Step 3: Implement the route, `publicTabs` and `MemberTabBar`**

The unread query is the one `MemberShell` uses. `MemberTabBar`: when `useSignedIn()` is true and `publicTabs(usePathname(), data)` is not null, render `TabBar` and a `md:hidden` spacer of the bar's height so the site footer is not covered. Signed-out visitors make no request.

- [ ] **Step 4: Run every check, then the manual check for PR 4**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

Manual at 390 px: signed out, `/search` shows no bar and makes no `/api/my/nav` request; signed in as a buyer, `/search` and a listing page show the bar; at 1440 px no bar.

- [ ] **Step 5: Commit, open PR 4**

```bash
git add apps/web/src
git commit -m "site: member tab bar on search and listing pages for signed-in members on phones"
```

---

## After the last task

- [ ] Run `pnpm typecheck && pnpm lint && pnpm test` on the branch tip. Expected: PASS.
- [ ] Add a "Portal and console redesign" section to `docs/STATUS.md`: stage 1 done, what is live, stages 2 to 5 next.
- [ ] Live check after each merge: the draft site and `console.vabrato.com` render the new frame at phone and computer width; no runtime errors in the Vercel logs.
