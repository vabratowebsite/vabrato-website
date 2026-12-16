# Buyer home (redesign stage 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/my/buyer` so it answers "where does each home stand and what changed": a navy band with the greeting and four linked numbers, the homes the buyer is pursuing as photo cards with a five-step bar, "Track a home" behind a button, the three latest changes, and three first steps for a buyer with nothing yet.

**Architecture:** Pure helpers in a new `apps/web/src/member/buyer.ts` turn tracked homes, listing cards, tours and alerts into display values (tested without a database). Presentational pieces go in `packages/ui` (`PortalBand`, `StatLinks`, `PursuitCard`, and a `bar` variant of `StatusLadder`). `MemberShell` already takes a `hero` (stage 2), so the band replaces the plain title. The page fetches and arranges.

**Tech Stack:** Next.js 15 App Router, React 19 server components, Tailwind with the `@vabrato/ui` preset, Vitest, Testing Library (jsdom for `*.test.tsx` in `packages/ui`), `renderToStaticMarkup` for component tests in `apps/web`.

**Spec:** `docs/superpowers/specs/2026-12-16-portal-console-redesign-design.md` (section "Screens", buyer home; Task 0 records the rulings below in it).

## Global Constraints

- `pnpm typecheck`, `pnpm lint` and `pnpm test` pass before the PR is marked ready (CI runs all three).
- No migrations, no RLS or policy changes, no new member tables, no new dependencies, no new colour tokens. Icons come from `packages/ui/src/web/icons.tsx`.
- MLS card data only through `cards()` (the `listing_cards` RPC); photos only through `resolveListingPhoto`, as plain `<img>` (review item 8). `MlsAttribution` whenever card data or the change list shows (MLS-1). Another broker's listing shows `IdxIcon` and "Listing courtesy of <office>" (MLS-2). Price alerts name the new price only (review item 3).
- `TrackForm` and its server action are unchanged; only where it sits changes.
- `MemberShell` keeps its props. No other page under `apps/web/src/app/my/` changes.
- No real listing photos, addresses or client details in the diff, tests or screenshots: `(sample)` addresses, `example.com` / `example.test` hosts, drawn images.
- WCAG 2.2 AA: targets at least 24 px (menu-like links 44 px); text contrast at least 4.5:1 (gold on navy is allowed); no information by colour alone; usable at 320 px and at 200% text.
- One PR (`feat/buyer-home`, "Redesign stage 3: buyer home"). Merged only after the owner's OK; merging `main` deploys production.

## Rulings against the spec (made while planning)

1. **Greeting by time of day.** "Good morning / afternoon / evening, Jordan" in Pacific time, as on the mockup, in place of "Welcome, Jordan". Cost: a buyer away from California sees the Bay Area's time of day.
2. **What the numbers count.** Saved homes (all) → Saved; New updates (unseen alerts) → What changed; Tours = requests that are requested or confirmed → Tours; Pursuing = tracked homes not lost or purchased → the list below on the same page. Cost: a buyer may expect Tours to count past tours too.
3. **Order of the cards.** Homes still being pursued first (newest first), then purchased, then lost. Cost: none.
4. **Badges.** At most two per card: the newest price alert for that home among the latest 20 alerts ("Price reduced", "Price changed", as the change list words them), and the next open house ("Open Sun 1–4 PM"). Not "Price ↓ $100K": the old price is not stored (review item 3). Cost: a price change older than the latest 20 alerts shows no badge.
5. **The address is the card's link**, stretched over the whole card, so a screen reader hears only the address as the link name. The thumbnail is decorative (`alt=""`): the address sits beside it. Cost: none.
6. **First steps** show when there are no saved homes, saved searches, tracked homes or tour requests. Then the band shows the greeting without numbers, and there is no change list. Cost: none.
7. **The change list stays the existing `AlertFeed`**, three items. The mockup's "tour confirmed" and "open house added" rows are not alert kinds today. Cost: tour news stays on the Tours page.
8. **The bar variant of `StatusLadder`** is new; the chips stay the default, so the pursuing detail page and the style guide do not change. Cost: two looks for the same ladder until stage 5 decides.

The Saved tab already holds saved homes and saved searches, so those two panels simply leave the home. The spec's "agent card" is the card at the foot of every portal page, which gained the photo and Message button in stage 2; nothing more is needed here.

## Review Focus

- A tracked home whose listing left the market (no card back): no photo, no price, no broken image; still its status. Pinned in Task 1.
- A tracked home with no listing key (typed by the buyer): same. Pinned in Task 1.
- Another broker's listing: the IDX mark and the office line. Pinned in Tasks 1 and 2.
- Lost and purchased homes: lost shows the word "Lost" instead of a bar; purchased shows a full bar; both sort after active homes. Pinned in Tasks 1 and 2.
- 320 px and 200% text: the four numbers wrap two by two, cards do not scroll sideways. Checked in the browser walk after the last task.

---

### Task 0: Record the rulings in the spec

**Files:**
- Modify: `docs/superpowers/specs/2026-12-16-portal-console-redesign-design.md` ("Buyer home" paragraph and its bullet; the Stages line names this plan)

- [ ] **Step 1:** Add rulings 1, 2, 4, 5 and 6 to the buyer home paragraph, marked "(revised for the stage 3 plan, 2026-12-16)".
- [ ] **Step 2: Commit**

```bash
git add docs/superpowers
git commit -m "docs: stage 3 plan (buyer home); spec revised with its rulings"
```

### Task 1: Buyer home helpers

**Files:**
- Create: `apps/web/src/member/buyer.ts`
- Modify: `apps/web/src/member/alerts.ts` (`FeedItem` gains `listingKey: string`)
- Test: `apps/web/src/member/buyer.test.ts`

**Interfaces:**
- Consumes: `SearchRow`, `cards` rows; `FeedItem`; `resolveListingPhoto`; `formatPrice`; `openHouseShort`; `LADDER_LABEL`, `STATUS_LABELS`, `isPropertyStatus` (`@vabrato/lib`).
- Produces:
  - `greeting(first: string | undefined, now?: Date): string`
  - `interface TrackedHome { id: string; address: string; status: string; listing_key: string | null }`
  - `orderPursuits(homes: TrackedHome[]): TrackedHome[]` (input is newest first; output keeps that within each group)
  - `pursuingCount(homes: TrackedHome[]): number`
  - `openTourCount(tours: { tour_status: string | null }[]): number` (null counts as requested)
  - `isNewBuyer(n: { saved: number; searches: number; tracked: number; tours: number }): boolean`
  - `interface PursuitView { id: string; href: string; title: string; photo: { src: string; alt: "" } | null; badges: { label: string; tone: "red" | "gold" | "navy" | "green" }[]; priceLine: string | null; step: LadderStep | null; statusLabel: string; courtesy: string | null }`
  - `pursuitViews(homes: TrackedHome[], cards: SearchRow[], feed: FeedItem[], supabaseUrl?: string): PursuitView[]`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import type { SearchRow } from "@/lib/public/listings";
import type { FeedItem } from "./alerts";
import { greeting, isNewBuyer, openTourCount, orderPursuits, pursuingCount, pursuitViews, type TrackedHome } from "./buyer";

const DB = "https://db.example.co";
const home = (id: string, status: string, listing_key: string | null = null): TrackedHome => ({ id, address: `${id} Sample St (sample)`, status, listing_key });
const card = (listing_key: string, over: Partial<SearchRow> = {}): SearchRow => ({
  listing_key, listing_id: null, standard_status: "Active", property_type: "Residential", property_sub_type: "Single Family Residence",
  list_price: 2395000, street: null, city: "San Carlos", postal_code: "94070", bedrooms_total: 3, bathrooms_total: 2, living_area: 1640,
  latitude: null, longitude: null, list_office_name: "Vabrato Real Estate Services", is_own_listing: true, address_display: true,
  on_market_date: null, modification_ts: "2026-12-10T00:00:00Z", photo_url: "https://photos.example.com/1.jpg", photo_storage_path: null,
  next_open_house_start: null, next_open_house_end: null, total_count: 1, ...over,
});
const alert = (id: number, listingKey: string, kind: FeedItem["kind"], label: string, tone: FeedItem["tone"]): FeedItem =>
  ({ id, kind, label, tone, title: "t", href: null, price: null, search: null, broker: null, at: "2026-12-15T00:00:00Z", seen: false, listingKey });

describe("buyer home helpers (redesign stage 3)", () => {
  it("greets by the time of day in California", () => {
    expect(greeting("Jordan", new Date("2026-12-16T17:00:00Z"))).toBe("Good morning, Jordan"); // 9 AM PT
    expect(greeting("Jordan", new Date("2026-12-16T21:00:00Z"))).toBe("Good afternoon, Jordan"); // 1 PM PT
    expect(greeting("Jordan", new Date("2026-12-17T03:00:00Z"))).toBe("Good evening, Jordan"); // 7 PM PT
    expect(greeting(undefined, new Date("2026-12-17T03:00:00Z"))).toBe("Good evening");
  });

  it("puts homes still pursued first, then purchased, then lost, keeping newest first", () => {
    const homes = [home("a", "lost"), home("b", "toured"), home("c", "purchased"), home("d", "watching")];
    expect(orderPursuits(homes).map((h) => h.id)).toEqual(["b", "d", "c", "a"]);
    expect(pursuingCount(homes)).toBe(2);
  });

  it("counts open tour requests and spots a buyer with nothing yet", () => {
    expect(openTourCount([{ tour_status: "requested" }, { tour_status: "confirmed" }, { tour_status: null }, { tour_status: "completed" }, { tour_status: "declined" }])).toBe(3);
    expect(isNewBuyer({ saved: 0, searches: 0, tracked: 0, tours: 0 })).toBe(true);
    expect(isNewBuyer({ saved: 0, searches: 0, tracked: 0, tours: 1 })).toBe(false);
  });

  it("builds a card from the listing: photo, price line, badges, step", () => {
    const [v] = pursuitViews(
      [home("p1", "offer_made", "L1")],
      [card("L1", { next_open_house_start: "2026-12-20T21:00:00Z", next_open_house_end: "2026-12-21T00:00:00Z" })],
      [alert(9, "L1", "price_drop", "Price reduced", "red"), alert(8, "L1", "price_change", "Price changed", "gold")],
      DB,
    );
    expect(v).toEqual({
      id: "p1",
      href: "/my/pursuing/p1",
      title: "p1 Sample St (sample)",
      photo: { src: "https://photos.example.com/1.jpg", alt: "" },
      badges: [{ label: "Price reduced", tone: "red" }, { label: "Open Sun 1–4 PM", tone: "navy" }],
      priceLine: "$2,395,000 · 3 bd · 2 ba",
      step: "Offer made",
      statusLabel: "Offer made",
      courtesy: null,
    });
  });

  it("names another broker, and shows no photo or price without a live card", () => {
    const [other, gone, typed, lost] = pursuitViews(
      [home("p1", "toured", "L1"), home("p2", "watching", "GONE"), home("p3", "watching"), home("p4", "lost", "L4")],
      [card("L1", { is_own_listing: false, list_office_name: "Example Realty (fictional)", photo_url: "https://fixture.invalid/x.jpg" }), card("L4")],
      [alert(1, "OTHER", "price_drop", "Price reduced", "red")],
      DB,
    );
    expect(other!.courtesy).toBe("Example Realty (fictional)");
    expect(other!.photo).toBeNull(); // the photo did not resolve
    expect(other!.badges).toEqual([]); // the alert was for another home
    for (const v of [gone!, typed!]) expect([v.photo, v.priceLine, v.courtesy]).toEqual([null, null, null]);
    expect([lost!.step, lost!.statusLabel]).toEqual([null, "Lost"]);
  });
});
```

- [ ] **Step 2: Run to see them fail**

Run: `pnpm --filter @vabrato/web exec vitest run src/member/buyer.test.ts`
Expected: FAIL, module `./buyer` not found.

- [ ] **Step 3: Implement `buyer.ts`, and add `listingKey: r.listing_key` to each `FeedItem` in `alertFeed`.** `greeting` reads the hour with `Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", hourCycle: "h23" })`: before 12 morning, before 18 afternoon, else evening. `pursuitViews` keys cards and the first price alert (`price_drop` or `price_change`, feed order = newest first) by listing key; the price line is `formatPrice` + beds and baths when present; the step is `LADDER_LABEL[status] ?? null`; an unknown status reads as watching (as the page does today).

- [ ] **Step 4: Run to see them pass**

Run: `pnpm --filter @vabrato/web exec vitest run src/member`
Expected: PASS (alerts and seller tests unchanged).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/member/buyer.ts apps/web/src/member/buyer.test.ts apps/web/src/member/alerts.ts
git commit -m "portal: buyer home helpers (greeting, counts, pursuit cards)"
```

### Task 2: `PortalBand`, `StatLinks`, `PursuitCard`, the ladder bar

**Files:**
- Create: `packages/ui/src/web/portal/PortalBand.tsx`, `StatLinks.tsx`, `PursuitCard.tsx`
- Modify: `packages/ui/src/web/portal/StatusLadder.tsx` (`variant?: "chips" | "bar"`), `packages/ui/src/web/index.ts`, `apps/web/src/app/styleguide/page.tsx`
- Test: `packages/ui/src/web/portal/buyer-home.test.tsx` (new)

**Interfaces:**
- Produces:
  - `PortalBand({ eyebrow, title, headingLevel?, children? }: { eyebrow: string; title: string; headingLevel?: "h1" | "h2"; children?: ReactNode })`: the navy band with the fan, for `MemberShell`'s `hero`.
  - `StatLinks({ items, tone, LinkComponent? }: { items: { key: string; value: string; label: string; href: string; highlight?: boolean }[]; tone: "dark" | "light"; LinkComponent?: LinkLike })`: a `ul` of links, each the number over its label, at least 44 px; `highlight` draws the number in gold (dark) or gold-ink (light). Stage 4 reuses the light tone.
  - `PursuitCard(props: PursuitView & { LinkComponent?: LinkLike })` (same field names as Task 1's `PursuitView`; `step: LadderStep | null`).
  - `StatusLadder` `variant="bar"`: the same `ol` and `li` (sr-only step names, "(done)", `aria-current="step"`), drawn as five segments with the current step's name shown beside them.

- [ ] **Step 1: Write the failing tests**

```tsx
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortalBand } from "./PortalBand";
import { PursuitCard } from "./PursuitCard";
import { StatLinks } from "./StatLinks";
import { StatusLadder } from "./StatusLadder";

const view = {
  id: "p1", href: "/my/pursuing/p1", title: "412 Alder Ln (sample)", photo: { src: "https://photos.example.com/1.jpg", alt: "" as const },
  badges: [{ label: "Price reduced", tone: "red" as const }], priceLine: "$2,395,000 · 3 bd · 2 ba", step: "Offer made" as const, statusLabel: "Offer made", courtesy: null,
};

describe("PortalBand", () => {
  it("is the page heading with its eyebrow and whatever sits under it", () => {
    render(<PortalBand eyebrow="Buyer portal" title="Good evening, Jordan"><p>numbers</p></PortalBand>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Good evening, Jordan");
    expect(screen.getByText("Buyer portal")).toBeInTheDocument();
    expect(screen.getByText("numbers")).toBeInTheDocument();
  });
});

describe("StatLinks", () => {
  it("makes each number a link named by its number and label", () => {
    render(<StatLinks tone="dark" items={[{ key: "saved", value: "6", label: "Saved homes", href: "/my/saved" }, { key: "new", value: "3", label: "New updates", href: "/my/alerts", highlight: true }]} />);
    expect(screen.getByRole("link", { name: "6 Saved homes" })).toHaveAttribute("href", "/my/saved");
    expect(screen.getByRole("link", { name: "3 New updates" }).className).toMatch(/min-h-\[44px\]/);
  });
});

describe("StatusLadder bar", () => {
  it("keeps the list semantics and shows the current step's name", () => {
    render(<StatusLadder variant="bar" current="Offer made" label="Progress for 412 Alder Ln" />);
    const steps = within(screen.getByRole("list", { name: "Progress for 412 Alder Ln" })).getAllByRole("listitem");
    expect(steps.map((s) => s.textContent)).toEqual(["Watching (done)", "Toured (done)", "Offer made", "In escrow", "Purchased"]);
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(screen.getAllByText("Offer made")).toHaveLength(2); // the sr-only step and the visible name
  });
});

describe("PursuitCard", () => {
  it("links by the address alone, with a decorative photo and the step bar", () => {
    render(<PursuitCard {...view} />);
    expect(screen.getByRole("link")).toHaveAccessibleName("412 Alder Ln (sample)");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/my/pursuing/p1");
    expect(screen.queryByRole("img")).toBeNull(); // alt="" keeps it out of the tree
    expect(screen.getByText("Price reduced")).toBeInTheDocument();
    expect(screen.getByText("$2,395,000 · 3 bd · 2 ba")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Progress for 412 Alder Ln (sample)" })).toBeInTheDocument();
  });
  it("shows the IDX mark for another broker, and the status word for a lost home", () => {
    render(<PursuitCard {...view} photo={null} courtesy="Example Realty (fictional)" step={null} statusLabel="Lost" />);
    expect(screen.getByRole("img", { name: "IDX listing" })).toBeInTheDocument();
    expect(screen.getByText(/Listing courtesy of Example Realty \(fictional\)/)).toBeInTheDocument();
    expect(screen.getByText("Lost")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
```

- [ ] **Step 2: Run to see them fail**

Run: `pnpm --filter @vabrato/ui exec vitest run src/web/portal/buyer-home.test.tsx`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement.** `PortalBand` draws like `SaleHero`'s band (navy, gold eyebrow, the fan faint at the right, `max-w-site` column) with the title in `font-display` at `display-sm`/`display-md`. `StatLinks` dark: white numbers in `font-display`, white labels, 2 columns below `sm` and 4 from `sm`; a real space between number and label in the markup, so the link reads "6 Saved homes". `PursuitCard`: a `relative` white card, thumbnail 112 px wide (placeholder panel without a photo), badges as `Pill`s, the address as an `h3` whose link carries `after:absolute after:inset-0`, the price line, the ladder bar (or a `Pill` with the status word when `step` is null), and the IDX line. Export the new parts.

- [ ] **Step 4: Style guide.** In `/styleguide#seller-home`'s neighbour, a "Buyer home" block: `PortalBand` (`headingLevel="h2"`) with `StatLinks` (sample numbers, `href="#buyer-home"`), then two `PursuitCard`s (one with no photo and a courtesy line). Sample data only.

- [ ] **Step 5: Run to see them pass**

Run: `pnpm --filter @vabrato/ui exec vitest run && pnpm --filter @vabrato/web exec vitest run`
Expected: PASS (the existing `StatusLadder` chip test still passes).

- [ ] **Step 6: Commit**

```bash
git add packages/ui/src apps/web/src/app/styleguide/page.tsx
git commit -m "ui: portal band, linked numbers, pursuit card, ladder bar"
```

### Task 3: The buyer home page

**Files:**
- Modify: `apps/web/src/app/my/buyer/page.tsx`
- Test: `apps/web/src/__tests__/guards.test.ts` (in "member and account guards")

**Interfaces:**
- Consumes: Tasks 1 and 2; `savedListings`, `cards`, `alertFeed`, `unseenAlertCount`, `mlsLastUpdated`, `TrackForm`, `AlertFeed`, the `my_tour_requests` RPC, a head count of `saved_searches`.

- [ ] **Step 1: Write the failing guard**

```ts
it("keeps the buyer home's MLS rules and layout (redesign stage 3)", () => {
  const page = read("app/my/buyer/page.tsx");
  expect(page).toMatch(/hero=\{\s*<PortalBand\b/);
  expect(page).toMatch(/<MlsAttribution\b/);
  expect(page).toMatch(/pursuitViews\(/);
  // Photos only through the helpers (resolveListingPhoto), never raw fields.
  expect(page).not.toMatch(/\bphoto_url\b|\bphoto_storage_path\b/);
  // Track a home sits behind a disclosure; the saved panels left the home.
  expect(page).toMatch(/<details\b[\s\S]*<TrackForm\b[\s\S]*<\/details>/);
  expect(page).not.toMatch(/title="Saved homes"|title="Saved searches"/);
});
```

- [ ] **Step 2: Run to see it fail**

Run: `pnpm --filter @vabrato/web exec vitest run src/__tests__/guards.test.ts`
Expected: FAIL (no `PortalBand` yet).

- [ ] **Step 3: Rewrite the page.** Data in one `Promise.all`: `savedListings`, the `saved_searches` head count, `alertFeed(db, 20)`, `unseenAlertCount`, tracked homes (newest first), `rpc("my_tour_requests")`, `mlsLastUpdated()`; then `cards(db, trackedKeys)`. Layout:
  - `MemberShell` `hero` = `PortalBand` (eyebrow "Buyer portal", `greeting(first)`), holding `StatLinks` (Saved homes → `/my/saved`, New updates → `/my/alerts` with `highlight` when above 0, Tours → `/my/tours`, Pursuing → `#pursuing`) unless `isNewBuyer`.
  - New buyer: a "Get started" panel with three numbered steps: search homes (a `Button` to `/search`), save homes and searches (one sentence on the heart and "Save search"), track a home found elsewhere (the disclosure below).
  - Otherwise `section#pursuing` "Homes I'm pursuing": the `PursuitCard`s from `pursuitViews(orderPursuits(...))`, or one line saying what tracking does when there are none.
  - In both cases, a `details` with a 44 px `summary` "Track a home" holding `TrackForm` (saved homes not yet tracked, as today).
  - "What changed": `AlertFeed` with the first three feed items and "All activity" (not for a new buyer).
  - `MlsAttribution` when any card or feed item shows.

- [ ] **Step 4: Run everything**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/my/buyer/page.tsx apps/web/src/__tests__/guards.test.ts
git commit -m "portal: buyer home on the band (numbers, pursuit cards, track a home, what changed)"
```

---

## After the last task

- [ ] Browser walk against the local stand-in (scratch tooling in `/tmp`, never committed), as the fictional buyer: give the stand-in saved homes, tracked homes on made-up listings (one another broker's, one gone, one typed, one lost), drawn photos, price alerts and tour requests, plus a buyer with nothing. Walk `/my/buyer` at 320, 390 and 1440 px and at 200% text. Expected: no sideways scroll, focus never covered, no broken images, one `h1`, axe clean apart from the deferred avatar finding.
- [ ] Before-and-after screenshots (fictional data, drawn images) in `docs/screenshots/redesign-3/`.
- [ ] Final whole-branch review, then `pnpm typecheck && pnpm lint && pnpm test` on the branch tip.
- [ ] `docs/STATUS.md`: stage 2 marked live (merged as `5211081`), and a stage 3 section (built, rulings, not live until merged).
- [ ] Open the PR; show the owner; merge only on her OK. After the merge: both production builds ready on the merge commit, CI green, no runtime errors, the style guide's buyer sample on the live draft, signed out.
