# Seller home (redesign stage 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/my/seller` so it answers "when do we close and what is next": a branded hero with the countdown and the home's photo, the wiring banner under it, the next step, the seller's to-dos, the listing numbers and photos, the full timeline, and an agent card with a photo and a Message button.

**Architecture:** Pure helpers in `apps/web/src/member/seller.ts` turn the deal, the timeline and the listing into display values (tested without a database). Presentational pieces go in `packages/ui` (`SaleHero`, `NextUpCard`, `TodoStateList`), and `AppShell` gains a `header` slot so a page can replace the plain title block with its own hero. `MemberShell` passes a new optional `hero` prop through and renders an upgraded agent card at the foot of every portal page. The page itself only fetches and arranges.

**Tech Stack:** Next.js 15 App Router, React 19 server components, Tailwind with the `@vabrato/ui` preset, Vitest, Testing Library (jsdom for `*.test.tsx` in `packages/ui`), `renderToStaticMarkup` for component tests in `apps/web` (`*.test.ts`, node).

**Spec:** `docs/superpowers/specs/2026-12-16-portal-console-redesign-design.md` (section "Screens", seller home; revised in Task 0 with the rulings below).

## Global Constraints

- `pnpm typecheck`, `pnpm lint` and `pnpm test` pass before the PR is marked ready (CI runs all three).
- No migrations, no RLS or policy changes, no new member tables, no new dependencies, no new colour tokens. Icons come from `packages/ui/src/web/icons.tsx` (`CalendarIcon`, `MessageIcon`, `PhoneIcon`, `CheckIcon` exist).
- `WiringBanner` text is unchanged and it is the first thing under the hero (money screen).
- MLS photos come only through `resolveListingPhoto` and render as plain `<img>` (unoptimized, review item 8). `MlsAttribution` shows whenever a feed photo or listing performance data shows (MLS-1). Only Vabrato's own listing shows photos here (MLS-2, ruling 2).
- `MemberShell` keeps its current props; `hero` is new and optional. No other file under `apps/web/src/app/my/` changes.
- No real listing photos, addresses or client details in the diff, tests or screenshots: `(sample)` addresses, `example.com` / `example.test` hosts, made-up images.
- WCAG 2.2 AA: 44 by 44 px targets; contrast at least 4.5:1 (gold text on navy only at large size, white text on navy otherwise); no information by colour alone; usable at 320 px and at 200% text; fixed bars never cover focus.
- One PR (`feat/seller-home`, PR "Redesign stage 2: seller home"). Merged only after the owner's OK; merging `main` deploys production.

## Rulings against the spec (made while planning)

1. **One photo source.** The spec named `listing_cards` for the hero. It returns only Active, ActiveUnderContract and Pending listings. The hero and the strip both come from `getListing` instead, the reader the public listing page uses, so the strip never links to a page that 404s and the page makes one listing read, not two. Cost if wrong: none found; both readers are IDX-level and anonymous.
2. **Photos only for our own listing.** When `is_own_listing` is false the hero shows the `BrandFan` panel and there is no strip, so no other broker's photo appears without its IDX line. A Vabrato seller's listing is our own in practice. Cost: a co-listed or referral sale shows no photos.
3. **One agent card, upgraded everywhere.** The spec put an agent card on the seller home; `MemberShell` already renders one at the foot of every portal page. That card gains the agent's photo and a Message button instead of a second card being added. Photo: only one uploaded in the console (`agent_profiles.photo_path`); otherwise initials. The `www.vabrato.com` headshots are not used: they do not load on the draft address. Cost: every portal page's footer changes, slightly taller.
4. **No fallback tiles.** Today an unlinked sale shows three tiles (ratified, close of escrow, open to-dos). The hero and the to-dos now carry all three, so the tiles show only for a linked listing, as the spec lists. Cost: none.
5. **"Next up" is not a link.** There is nothing to open. Cost: none.
6. **The photo read is best effort.** If the listing read fails, the page renders with the panel and no strip, and logs the error. The sale timeline must not fail because of a photo. Cost: a failing listing read is only visible in the logs.
7. **The style guide shows the hero.** `/styleguide` gets a sample seller hero (panel state), so the look can be checked on the live draft site while signed out. Cost: one more style guide example.

The Activity page already shows views by week, so "weekly listing activity moves to the Activity page" needs no change there; the panel just leaves the home.

## Review Focus

- A listing whose photos all fail to resolve (fixture host `*.invalid`, an `http:` URL): the panel shows, no strip, no broken image. Pinned in Task 1.
- Another broker's listing linked to the sale: no photos at all. Pinned in Task 1.
- The listing read throws: the page still renders, panel and no strip. Pinned in Task 1.
- A deal with no milestones, and one where every milestone is done: no "0 of 0", no "Next up". Pinned in Task 1.
- 320 px wide and 200% text: the countdown number and words wrap, nothing scrolls sideways, the tab bar covers nothing. Checked in the browser walk after the last task.

---

### Task 0: Revise the spec's seller home section

**Files:**
- Modify: `docs/superpowers/specs/2026-12-16-portal-console-redesign-design.md` (the "Seller home" paragraph and its two bullets)

- [ ] **Step 1:** Replace the photo-source bullets with rulings 1, 2 and 6, and the agent card sentence with ruling 3, each marked "(revised for the stage 2 plan, 2026-12-16)". Change the Stages line "Stages 2 to 5 get their plans when their turn comes" to name this plan for stage 2.
- [ ] **Step 2: Commit**

```bash
git add docs/superpowers
git commit -m "docs: stage 2 plan (seller home); spec revised for the photo source and agent card"
```

### Task 1: Seller home helpers

**Files:**
- Modify: `apps/web/src/member/seller.ts`
- Test: `apps/web/src/member/seller.test.ts`

**Interfaces:**
- Consumes: `SellerTimeline` and `fmtShort` (`@vabrato/lib`), `resolveListingPhoto` (`@/lib/photos`), `Listing` (`@/lib/public/listings`), `listingPath` (`@/lib/format`), `addressParts` (`@/app/(site)/listing/[key]/listing-data`, as the San Carlos Life page already imports it).
- Produces:
  - `closingCountdown(deal: Pick<SellerDeal, "status">, coe: string, today: string): { count: string | null; text: string }`
  - `coeLine(status: SellerDeal["status"], coe: string): string | null`
  - `saleProgress(t: SellerTimeline): { done: number; total: number; next: { title: string; date: string } | null } | null` (null when there are no milestones)
  - `sortTodos(todos: SellerTodo[]): SellerTodo[]` (open first, then done; each by `due_date`)
  - `interface ListingPhoto { src: string; alt: string }`
  - `listingPhotos(listing: Pick<Listing, "is_own_listing" | "mls_media"> | null, supabaseUrl?: string): { hero: ListingPhoto | null; strip: ListingPhoto[] }`
  - `sellerListing(key: string | null, load: (key: string) => Promise<Listing | null>, supabaseUrl?: string): Promise<{ hero: ListingPhoto | null; strip: ListingPhoto[]; href: string | null }>`

- [ ] **Step 1: Write the failing tests** (append to `seller.test.ts`; add the six new names to the file's existing import from `./seller`; `deal()` is the file's existing fixture)

```ts
const DB = "https://db.example.co";
const m = (sort_order: number, url: string | null, short_description: string | null = null, storage_path: string | null = null) =>
  ({ media_key: `k${sort_order}`, sort_order, url, storage_path, short_description, width: null, height: null });
const media = [
  m(2, "https://photos.example.com/2.jpg"),
  m(1, "https://photos.example.com/1.jpg", "Front of the home"),
  m(3, "https://fixture.invalid/3.jpg"),
  m(4, null, null, "L1/4.jpg"),
  m(5, "http://photos.example.com/5.jpg"),
  m(6, "https://photos.example.com/6.jpg"),
  m(7, "https://photos.example.com/7.jpg"),
  m(8, "https://photos.example.com/8.jpg"),
];

describe("seller home helpers (redesign stage 2)", () => {
  it("splits the countdown into the big number and its words, matching the headline", () => {
    const cases = [
      ["active", "2026-11-25", "2026-11-10"],
      ["active", "2026-11-11", "2026-11-10"],
      ["active", "2026-11-10", "2026-11-10"],
      ["active", "2026-11-09", "2026-11-10"],
      ["closed", "2026-11-10", "2026-11-20"],
      ["cancelled", "2026-11-10", "2026-11-01"],
    ] as const;
    expect(cases.map(([s, coe, today]) => closingCountdown(deal("a", s), coe, today))).toEqual([
      { count: "15", text: "days to closing" },
      { count: "1", text: "day to closing" },
      { count: null, text: "Closing today" },
      { count: null, text: "Closing in progress" },
      { count: null, text: "Closed" },
      { count: null, text: "Sale cancelled" },
    ]);
    for (const [s, coe, today] of cases) {
      const c = closingCountdown(deal("a", s), coe, today);
      expect([c.count, c.text].filter(Boolean).join(" ")).toBe(closingHeadline(deal("a", s), coe, today));
    }
  });

  it("names the closing day in full", () => {
    expect(coeLine("active", "2026-12-30")).toBe("Closing Wednesday, December 30");
    expect(coeLine("closed", "2026-12-30")).toBe("Close of escrow Wednesday, December 30");
    expect(coeLine("cancelled", "2026-12-30")).toBeNull();
  });

  it("counts steps done and names the next one", () => {
    const milestones = [
      { key: "ratified", label: "Contract ratified", date: "2026-11-04", complete: true },
      { key: "contingency:appraisal", label: "Appraisal contingency removal", date: "2026-11-13", complete: false },
      { key: "coe", label: "Close of escrow", date: "2026-11-25", complete: false },
    ];
    expect(saleProgress({ coe: "2026-11-25", nextIndex: 1, milestones })).toEqual({
      done: 1,
      total: 3,
      next: { title: "Appraisal contingency removal", date: "Fri, Nov 13" },
    });
    expect(saleProgress({ coe: "2026-11-25", nextIndex: -1, milestones: milestones.map((x) => ({ ...x, complete: true })) })).toEqual({ done: 3, total: 3, next: null });
    expect(saleProgress({ coe: "2026-11-25", nextIndex: -1, milestones: [] })).toBeNull();
  });

  it("lists open to-dos first, each group by due date", () => {
    const t = (title: string, due_date: string, done: boolean) => ({ title, due_date, done });
    expect(sortTodos([t("B", "2026-11-20", true), t("C", "2026-11-18", false), t("A", "2026-11-12", false), t("D", "2026-11-01", true)]).map((x) => x.title)).toEqual(["A", "C", "D", "B"]);
  });

  it("takes the hero and up to four more photos, only through resolveListingPhoto", () => {
    expect(listingPhotos({ is_own_listing: true, mls_media: media }, DB)).toEqual({
      hero: { src: "https://photos.example.com/1.jpg", alt: "Front of the home" },
      strip: [
        { src: "https://photos.example.com/2.jpg", alt: "Listing photo 2" },
        { src: `${DB}/storage/v1/object/public/mls-photos/L1/4.jpg`, alt: "Listing photo 3" },
        { src: "https://photos.example.com/6.jpg", alt: "Listing photo 4" },
        { src: "https://photos.example.com/7.jpg", alt: "Listing photo 5" },
      ],
    });
  });

  it("shows no photos for another broker's listing, a missing listing, or photos that do not resolve", () => {
    const none = { hero: null, strip: [] };
    expect(listingPhotos({ is_own_listing: false, mls_media: media }, DB)).toEqual(none);
    expect(listingPhotos(null, DB)).toEqual(none);
    expect(listingPhotos({ is_own_listing: true, mls_media: [m(1, "https://fixture.invalid/1.jpg"), m(2, "http://photos.example.com/2.jpg")] }, DB)).toEqual(none);
  });

  it("reads the listing best effort: a failed read leaves the page without photos", async () => {
    const empty = { hero: null, strip: [], href: null };
    expect(await sellerListing(null, async () => { throw new Error("not called"); }, DB)).toEqual(empty);
    expect(await sellerListing("L1", async () => { throw new Error("listing query failed"); }, DB)).toEqual(empty);
    expect(await sellerListing("L1", async () => null, DB)).toEqual(empty);
  });
});
```

(`sellerListing` with a loaded own listing returns `href = listingPath(addressParts(listing))`; that path logic is already tested with the listing page, so it is not re-tested here.)

- [ ] **Step 2: Run to see them fail**

Run: `pnpm --filter @vabrato/web exec vitest run src/member/seller.test.ts`
Expected: FAIL, the new imports are not exported.

- [ ] **Step 3: Implement the seven exports in `seller.ts`.** `closingCountdown` mirrors `closingHeadline` (keep `closingHeadline`; the "1 day" case uses "day"). `coeLine` formats with `toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" })` on `${coe}T12:00:00Z`. `listingPhotos` sorts `mls_media` by `sort_order`, maps through `resolveListingPhoto`, drops nulls; alt is the trimmed `short_description` or `Listing photo N` (N counts shown photos, hero = 1). `sellerListing` catches, logs with `console.error`, and returns the empty result.

- [ ] **Step 4: Run to see them pass**

Run: `pnpm --filter @vabrato/web exec vitest run src/member/seller.test.ts`
Expected: PASS, including the five existing tests.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/member/seller.ts apps/web/src/member/seller.test.ts
git commit -m "portal: seller home helpers (countdown, progress, sorted to-dos, listing photos)"
```

### Task 2: `SaleHero`, `NextUpCard`, `TodoStateList`, and `AppShell`'s header slot

**Files:**
- Create: `packages/ui/src/web/portal/SaleHero.tsx`, `NextUpCard.tsx`, `TodoStateList.tsx`
- Modify: `packages/ui/src/web/portal/AppShell.tsx`, `packages/ui/src/web/index.ts`, `apps/web/src/app/styleguide/page.tsx`
- Test: `packages/ui/src/web/portal/seller-home.test.tsx` (new), `packages/ui/src/web/portal/app-shell.test.tsx`

**Interfaces:**
- Consumes: `Pill`, `PillTone`, `BrandFan`, `CalendarIcon`, `cx`.
- Produces:
  - `AppShellProps.header?: ReactNode`: replaces the eyebrow, title and `pageActions` block; rendered inside `data-page-header`, full width (no column wrapper, so a navy band can run edge to edge). The node must contain the page's heading.
  - `SaleHero(props: { eyebrow: string; count: string | null; text: string; dateLine: string | null; status: { label: string; tone: PillTone }; progress: { done: number; total: number } | null; photo: { src: string; alt: string } | null; headingLevel?: "h1" | "h2" })`
  - `NextUpCard({ title, date }: { title: string; date: string })`
  - `TodoStateList({ items, label }: { items: { title: string; due: string; done: boolean }[]; label: string })`

Look (mockup canvas boards "Main" and "SellerDesktop"): navy band with the eyebrow in gold, the count in `font-display` very large beside the words, the date line under them, a segmented progress bar (gold for done) with the visible text "3 of 7 steps done", the status pill in the text column. Below `md` the photo (or panel) sits above the band; from `md` it sits to the right. Without a photo, the `BrandFan` panel takes its place.

- [ ] **Step 1: Write the failing tests**

```tsx
// seller-home.test.tsx
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NextUpCard } from "./NextUpCard";
import { SaleHero } from "./SaleHero";
import { TodoStateList } from "./TodoStateList";

const hero = {
  eyebrow: "Seller portal · 88 Fictional Dr, San Carlos (sample)",
  count: "14",
  text: "days to closing",
  dateLine: "Closing Wednesday, December 30",
  status: { label: "In escrow", tone: "green" as const },
  progress: { done: 3, total: 7 },
  photo: null,
};

describe("SaleHero", () => {
  it("is the page heading, and the countdown reads as one phrase", () => {
    render(<SaleHero {...hero} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^14 days to closing$/);
    expect(screen.getByText("Seller portal · 88 Fictional Dr, San Carlos (sample)")).toBeInTheDocument();
    expect(screen.getByText("Closing Wednesday, December 30")).toBeInTheDocument();
    expect(screen.getByText("3 of 7 steps done")).toBeInTheDocument();
    expect(screen.getByText("In escrow")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull(); // the fan panel and the bar are decorative
  });
  it("shows the home's photo with its text alternative", () => {
    render(<SaleHero {...hero} photo={{ src: "https://photos.example.com/1.jpg", alt: "Front of the home" }} />);
    expect(screen.getByRole("img", { name: "Front of the home" })).toHaveAttribute("src", "https://photos.example.com/1.jpg");
  });
  it("shows a closed sale without a number or progress", () => {
    render(<SaleHero {...hero} count={null} text="Closed" dateLine="Close of escrow Wednesday, December 30" status={{ label: "Closed", tone: "navy" }} progress={null} headingLevel="h2" />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Closed$/);
    expect(screen.queryByText(/steps done/)).toBeNull();
  });
});

describe("NextUpCard", () => {
  it("names the next step and its date", () => {
    render(<NextUpCard title="Appraisal contingency removal" date="Fri, Dec 18" />);
    const card = screen.getByRole("region", { name: /Next up/ });
    expect(card).toHaveTextContent("Next up · Fri, Dec 18");
    expect(card).toHaveTextContent("Appraisal contingency removal");
    expect(within(card).queryByRole("link")).toBeNull();
  });
});

describe("TodoStateList", () => {
  it("shows each to-do's state in words and offers nothing to tick", () => {
    render(
      <TodoStateList
        label="Your to-dos"
        items={[
          { title: "Confirm move-out date with movers", due: "Mon, Dec 21", done: false },
          { title: "Sign seller disclosures", due: "Wed, Dec 2", done: true },
        ]}
      />,
    );
    const items = within(screen.getByRole("list", { name: "Your to-dos" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("To do: Confirm move-out date with movers");
    expect(items[0]).toHaveTextContent("Mon, Dec 21");
    expect(items[1]).toHaveTextContent("Done: Sign seller disclosures");
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
```

```tsx
// app-shell.test.tsx, inside describe("AppShell")
it("takes a page's own header in place of the title block", () => {
  render(
    <AppShell {...base} variant="top" eyebrow="Plain eyebrow" pageActions={<span>Pill</span>} header={<h1>Hero heading</h1>}>
      body
    </AppShell>,
  );
  expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Hero heading"]);
  expect(screen.queryByText("Plain eyebrow")).toBeNull();
  expect(screen.queryByText("Pill")).toBeNull();
  expect(screen.getByText("Hero heading").closest("[data-page-header]")).not.toBeNull();
});
```

- [ ] **Step 2: Run to see them fail**

Run: `pnpm --filter @vabrato/ui exec vitest run src/web/portal/seller-home.test.tsx src/web/portal/app-shell.test.tsx`
Expected: FAIL, the modules and the `header` prop do not exist.

- [ ] **Step 3: Implement the three components and the `header` prop; export them from `index.ts`.** The heading is `{count && <span>{count}</span>} <span>{text}</span>` inside `h1`/`h2` so it reads as one phrase. The progress bar is `aria-hidden`; the text "N of M steps done" carries it. `NextUpCard` is a `section` labelled by its heading. `TodoStateList` rows: an `aria-hidden` circle (outline when open, filled navy with `CheckIcon` when done), the title with an `sr-only` "To do: " or "Done: " prefix, the date; each row at least 44 px tall.

- [ ] **Step 4: Add the style guide example.** In `/styleguide`, beside the existing AppShell example, a "Seller home hero" block: `SaleHero` with the `hero` sample values above, `headingLevel="h2"`, `photo={null}`; then `NextUpCard` and `TodoStateList` with the same sample rows.

- [ ] **Step 5: Run to see them pass**

Run: `pnpm --filter @vabrato/ui exec vitest run && pnpm --filter @vabrato/web exec vitest run`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/ui/src apps/web/src/app/styleguide/page.tsx
git commit -m "ui: seller hero, next-up card, read-only to-do rows; AppShell header slot"
```

### Task 3: Agent card with photo and Message; `MemberShell` hero

**Files:**
- Create: `apps/web/src/member/components/AgentContactCard.tsx` (moved out of `MemberShell.tsx`)
- Modify: `apps/web/src/member/components/MemberShell.tsx`, `apps/web/src/member/session.ts`
- Test: `apps/web/src/member/components/agent-contact-card.test.ts`

**Interfaces:**
- Consumes: `agentPhotoUrl` (`@vabrato/lib`), `Avatar` and `initials` (`@/member/nav`), `ORG`.
- Produces:
  - `type AgentCard` (in `session.ts`) gains `photo_path`; `assignedAgent` selects it.
  - `AgentContactCard({ agent, supabaseUrl }: { agent: AgentCard | null; supabaseUrl?: string })` (default `process.env.NEXT_PUBLIC_SUPABASE_URL`).
  - `MemberShell` prop `hero?: ReactNode`, passed to `AppShell` as `header`.

- [ ] **Step 1: Write the failing test**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AgentContactCard } from "./AgentContactCard";

const DB = "https://db.example.co";
const PHOTO = "0b6c5c1e-1111-4222-8333-444455556666/headshot.jpg";
const agent = { slug: "pat-example", display_name: "Pat Example", title: "Realtor", phone: "(650) 555-0100", email: "pat@example.test", photo_path: PHOTO };
const html = (a: typeof agent | null) => renderToStaticMarkup(createElement(AgentContactCard, { agent: a, supabaseUrl: DB }));

describe("AgentContactCard", () => {
  it("shows the agent's uploaded photo, a Message button and the phone", () => {
    const out = html(agent);
    expect(out).toContain(`src="${DB}/storage/v1/object/public/agent-photos/${PHOTO}"`);
    expect(out).toContain('alt="Photo of Pat Example"');
    expect(out).toMatch(/<a[^>]*href="\/my\/messages"[^>]*>.*?Message.*?<\/a>/s);
    expect(out).toContain('href="tel:6505550100"');
    expect(out).toContain('href="/team/pat-example"');
  });
  it("falls back to initials, never to another site's headshot", () => {
    const out = html({ ...agent, photo_path: null });
    expect(out).not.toContain("<img");
    expect(out).toContain(">PE<");
  });
  it("shows the team, with Message, when no agent is assigned", () => {
    const out = html(null);
    expect(out).toContain("Your team");
    expect(out).toMatch(/<a[^>]*href="\/my\/messages"[^>]*>.*?Message.*?<\/a>/s);
    expect(out).toContain('href="tel:');
  });
});
```

- [ ] **Step 2: Run to see it fail**

Run: `pnpm --filter @vabrato/web exec vitest run src/member/components/agent-contact-card.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement.** Move the card out of `MemberShell.tsx`, add the 56 px round photo (a plain `<img>` with the same `eslint-disable` line `AgentPhoto` uses; or the `initials()` in a navy circle), the name linking to `/team/<slug>`, the title, a Message button (`Button`-style link, 44 px) to `/my/messages`, then phone and email as today. `MemberShell` renders `<AgentContactCard agent={agent} />` in the footer and passes `hero` to `AppShell`'s `header`.

- [ ] **Step 4: Run to see it pass**

Run: `pnpm --filter @vabrato/web exec vitest run`
Expected: PASS (the frame and nav tests still pass).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/member
git commit -m "portal: agent card with photo and Message on every page; MemberShell hero slot"
```

### Task 4: Listing photo strip

**Files:**
- Create: `apps/web/src/member/components/ListingPhotoStrip.tsx`
- Test: `apps/web/src/member/components/listing-photo-strip.test.ts`

**Interfaces:**
- Consumes: `ListingPhoto` (Task 1).
- Produces: `ListingPhotoStrip({ photos, href }: { photos: ListingPhoto[]; href: string | null })`, renders nothing when `photos` is empty.

- [ ] **Step 1: Write the failing test**

```ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListingPhotoStrip } from "./ListingPhotoStrip";

const p = (n: number) => ({ src: `https://photos.example.com/${n}.jpg`, alt: `Listing photo ${n}` });

describe("ListingPhotoStrip", () => {
  it("shows up to four photos, lazily, and links to the listing page", () => {
    const out = renderToStaticMarkup(createElement(ListingPhotoStrip, { photos: [p(2), p(3), p(4), p(5), p(6)], href: "/listing/L1/88-fictional-dr-san-carlos" }));
    expect(out.match(/<img /g)).toHaveLength(4);
    expect(out).toContain('loading="lazy"');
    expect(out).toContain('alt="Listing photo 5"');
    expect(out).not.toContain("6.jpg");
    expect(out).toMatch(/href="\/listing\/L1\/88-fictional-dr-san-carlos"[^>]*>View the listing/);
  });
  it("renders nothing without photos, and no link without a page", () => {
    expect(renderToStaticMarkup(createElement(ListingPhotoStrip, { photos: [], href: "/listing/L1/x" }))).toBe("");
    expect(renderToStaticMarkup(createElement(ListingPhotoStrip, { photos: [p(2)], href: null }))).not.toContain("View the listing");
  });
});
```

- [ ] **Step 2: Run to see it fail**

Run: `pnpm --filter @vabrato/web exec vitest run src/member/components/listing-photo-strip.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement** a `section` titled "Your listing photos" (`h2`, panel style), a 2-column grid below `md` and 4 from `md`, each a plain `<img>` (4:3, `object-cover`, `loading="lazy"`, `decoding="async"`, the `AgentPhoto` eslint-disable line), and a "View the listing" text link (plain `<a>`: the listing page is outside the portal).

- [ ] **Step 4: Run to see it pass.** Same command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/member/components
git commit -m "portal: listing photo strip for the seller home"
```

### Task 5: The seller home page

**Files:**
- Modify: `apps/web/src/app/my/seller/page.tsx`
- Test: `apps/web/src/__tests__/guards.test.ts` (in "member and account guards")

**Interfaces:**
- Consumes: everything above; `getListing` (`@/lib/public/listings`).

- [ ] **Step 1: Write the failing guard**

```ts
it("keeps the seller home's money and MLS rules (redesign stage 2)", () => {
  const page = read("app/my/seller/page.tsx");
  const body = page.slice(page.indexOf("const today")); // the deal branch
  expect(body).toMatch(/hero=\{\s*<SaleHero\b/);
  // The wiring banner comes before every other block of the page body.
  const at = (s: string) => body.indexOf(s);
  expect(at("<WiringBanner")).toBeGreaterThan(at("hero={"));
  for (const later of ["<NextUpCard", "<Panel", "<KpiTile", "<ListingPhotoStrip", "<Timeline"]) expect(at("<WiringBanner")).toBeLessThan(at(later));
  expect(page).toMatch(/<MlsAttribution\b/);
  expect(page).toMatch(/sellerListing\(/);
  // Photos only through the helpers (resolveListingPhoto), never raw media fields.
  expect(page).not.toMatch(/\bphoto_url\b|\bstorage_path\b|\.url\b|mls_media/);
  expect(page).not.toMatch(/ActivityBars/);
});
```

- [ ] **Step 2: Run to see it fail**

Run: `pnpm --filter @vabrato/web exec vitest run src/__tests__/guards.test.ts`
Expected: FAIL (no `SaleHero` yet).

- [ ] **Step 3: Rewrite the deal branch of the page.** Data: add `sellerListing(deal.listing_key, getListing)` to the existing `Promise.all`. `MemberShell` gets `hero={<SaleHero eyebrow={`Seller portal · ${deal.address}`} {...closingCountdown(...)} dateLine={coeLine(deal.status, timeline.coe)} status={STATUS_PILL[deal.status]} progress={saleProgress(timeline)} photo={listing.hero} />}` (`title` stays `closingHeadline(...)` for the prop's sake). Body, in this order, the same order on every width:
  1. `WiringBanner` (unchanged props);
  2. the test-sale note when `is_test`;
  3. the "Your sales" switcher when there are several, as `next/link` links;
  4. `NextUpCard` when the deal is active and `saleProgress(...).next` exists;
  5. "Your to-dos" panel: `TodoStateList` of `sortTodos(todos)` with dates through `fmtShort`, the existing caption and Message link; the existing empty text when there are none (from `lg`, items 4 and 5 may sit side by side);
  6. the four KPI tiles when the listing is linked (nothing otherwise);
  7. `ListingPhotoStrip` with `listing.strip` and `listing.href`;
  8. "Your sale timeline" panel with "Add to calendar", unchanged;
  9. `MlsAttribution` when the listing is linked or any listing photo shows.
  The no-sale branch is unchanged. Remove `ActivityBars`, `activityBars` and the "Weekly listing activity" panel from this page (the Activity page keeps its chart).

- [ ] **Step 4: Run everything**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/my/seller/page.tsx apps/web/src/__tests__/guards.test.ts
git commit -m "portal: seller home on the new hero (countdown, next up, to-dos, photos, timeline)"
```

---

## After the last task

- [ ] Browser walk against the local stand-in (scratch tooling in `/tmp`, never committed), as the fictional seller: give the stand-in's sample deal a listing key and two made-up images served from its storage path; walk `/my/seller` at 320, 390 and 1440 px and at 200% text. Expected: no sideways scroll, focus never covered, axe finds no WCAG A/AA violations, the hero shows photo and panel states, a closed and a cancelled deal render, several sales switch.
- [ ] Before-and-after screenshots (fictional data and made-up images only) in `docs/screenshots/redesign-2/`.
- [ ] Final whole-branch review, then `pnpm typecheck && pnpm lint && pnpm test` on the branch tip. Expected: PASS.
- [ ] `docs/STATUS.md`: stage 2 section (built, what changed, rulings, not live until merged).
- [ ] Open the PR; show the owner; merge only on her OK. After the merge: both production deployments ready on the merge commit, CI green, no runtime errors; the style guide's seller hero checked on the live draft signed out. The signed-in seller home is the owner's look.
