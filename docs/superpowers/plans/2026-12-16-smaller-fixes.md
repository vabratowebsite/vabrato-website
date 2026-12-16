# Smaller fixes (redesign stage 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the redesign: a title for every page in the browser tab, member Messages that work like a chat, and the small fixes set aside in stages 1 to 4, then MLS-safe mockups of the new screens and the status file.

**Architecture:** Two pull requests. **PR 1** (`feat/titles-chat`, Tasks 0 to 2): static `metadata` per page under a title template in each app's layout; Messages reads the newest 200, shows them in a scrolling log that opens at the newest, keeps the box to write in at the bottom of the screen, and refreshes itself. **PR 2** (`feat/smaller-fixes`, branched from PR 1's tip, Tasks 3 to 7): small fixes in `packages/ui` and the portal, the console's icon, mockups. Pure helpers carry the logic and the tests; pages arrange.

**Tech Stack:** Next.js 15 App Router (Metadata API), React 19, Tailwind with the `@vabrato/ui` preset, Vitest (node in the apps, jsdom in `packages/ui`).

**Spec:** `docs/superpowers/specs/2026-12-16-portal-console-redesign-design.md` (section "Stage 5"; the deferred items are listed under stages 1 to 4 in `docs/STATUS.md`; Task 0 records the rulings below).

## Global Constraints

- `pnpm typecheck`, `pnpm lint` and `pnpm test` pass before each PR is marked ready (CI runs all three).
- No migrations, no RLS or policy changes, no new dependencies, no new colour tokens.
- `WiringBanner` stays on Messages, above the conversation. Message bodies stay plain text (review item 9).
- MLS-1 and MLS-2: another broker's listing shows the IDX mark and listing broker wherever it shows.
- While the demo link is off, `/demo` must answer exactly like an address that does not exist (no loading screen above it, no title of its own).
- No real client details, addresses, listings or photos in the diff, tests, screenshots or `docs/mockups`.
- WCAG 2.2 AA: targets at least 24 px; contrast 4.5:1; usable at 320 px and 200% text; nothing focused hidden under a bar.
- Each PR is merged only after the owner's OK; merging `main` deploys production. PR 1 merges first.

## Rulings against the spec (made while planning)

1. **Titles are fixed words per page, never a person's name or an address.** A lead's page is "Lead", a sale's is "Deal", a member's listing is "Listing". Tab titles end up in browser history and synced devices. Cost: two leads open in two tabs have the same title.
2. **Title patterns:** portal "Saved homes | My portal | Vabrato", console "Leads | Vabrato Console". `/my` (it only redirects) and `/demo` keep the layout's default title. Cost: none.
3. **Messages shows the newest 200** (today it shows the oldest 200, so a long conversation never shows its latest messages), oldest first, in a scrolling area that opens at the newest message. The wiring banner stays above it. Cost: older messages beyond 200 are not shown (as today, the other way round).
4. **The box to write in stays on screen** just above the tab bar on a phone (at the bottom of the window on a computer) while the conversation is in view. Cost: a little less room for messages.
5. **Messages refreshes itself every 30 seconds while the page is in view, and when the member comes back to it.** It only marks messages read when one from the team is unread (today it calls that on every load). A message being typed is kept. Cost: one server read every 30 seconds while someone keeps the page open.
6. **Shorter page headers on a phone:** the page title is 24 px below tablet width (28 px from it) and the title block's padding is 12 px instead of 16. Cost: none.
7. **The avatar button's spoken name starts with the initials it shows** ("OO, My profile, signed in as Olive Owner"), so it matches what is seen (WCAG 2.5.3). Cost: screen readers read the two letters first.
8. **No Message button on the Messages page** (the agent card's button led to the page you are on). Cost: none.
9. **The change list ("What changed") shows the IDX mark** beside "Listing courtesy of …" for another broker's listing, and its title links are at least 24 px tall. Cost: none.
10. **The portal's loading placeholder only on pages that have the frame.** It moves from `/my` to each framed section, as the console's did in stage 1, so `/my` and `/my/welcome` (which redirect, or have no frame) show nothing first and redirect cleanly. Cost: a loading file per section.
11. **The tab bar on search and listing pages asks for the member's menu only on phones** (it is hidden from tablet width up). Cost: none.
12. **The console gets the website's icon** (the same file). Cost: none; it is still the placeholder icon until the real logo file arrives.
13. **Mockups:** four new MLS-safe pictures in `docs/mockups/` (menu, seller home, buyer home, console Today), cut from the redesign screenshots already in the repo. Cost: about 0.6 MB of pictures.

## Review Focus

- Messages: a refresh while the member is typing keeps the text; a new message from the team scrolls into view only if they were already at the newest one (reading older messages is not yanked away). Pinned in Task 2.
- Messages: the box to write in never covers the focused element (at 320 px and 200% text). Checked in the browser walk.
- `/demo` with its link off still answers 404 with the same title as any missing address. Pinned in Task 1 and checked after each merge.
- `/my` and `/my/welcome` answer a redirect without a placeholder first; every framed portal section still has one. Pinned in Task 6.
- The tab bar on search and listing pages still appears on a phone after rotating from landscape. Pinned in Task 6 (it listens for the width change).

---

## PR 1: page titles and Messages as a chat (`feat/titles-chat`)

### Task 0: Record the rulings in the spec

**Files:**
- Modify: `docs/superpowers/specs/2026-12-16-portal-console-redesign-design.md` ("Stage 5", the Stages line)

- [ ] **Step 1:** Add rulings 1 to 13 under "Stage 5", marked "(revised for the stage 5 plan, 2026-12-16)", and name this plan in the Stages line.
- [ ] **Step 2: Commit**

```bash
git add docs/superpowers
git commit -m "docs: stage 5 plan (smaller fixes); spec revised with its rulings"
```

### Task 1: A title for every page

**Files:**
- Modify: `apps/web/src/app/my/layout.tsx`, `apps/va/src/app/layout.tsx`, every `page.tsx` under `apps/web/src/app/my` and `apps/va/src/app` except `my/page.tsx` and `demo/page.tsx`
- Test: create `apps/web/src/__tests__/titles.test.ts`, `apps/va/src/components/titles.test.ts`

**Interfaces:**
- Produces: layouts' `metadata.title = { template, default }`; each page `export const metadata = { title: "<words>" }` (a string literal).

Titles (portal; template `%s | My portal | Vabrato`, default `My portal | Vabrato`):
account "Account and alerts" · alerts "What changed" · assistant "Ask Vabrato" · buyer "Buying" · compare "Compare homes" · documents "Documents" · drafts "My drafts" · flyers "My flyers" · flyers/[id] "Flyer" · listing/[key] "Listing" · messages "Messages" · more "More" · pursuing/[id] "Home I'm pursuing" · saved "Saved homes" · searches "Saved searches" · seller "My sale" · seller/performance "Listing activity" · sold "Sold near me" · todos "My to-dos" · tours "Tours" · welcome "Welcome".

Titles (console; template `%s | Vabrato Console`, default `Vabrato Agent Console`):
(today) "Today" · appointments/[id] "Appointment" · assistant "Assistant" · cmas "CMAs" · cmas/new "New CMA" · cmas/[id] "CMA" · content "Content" · content/[id] "Content draft" · content/edit "Edit content" · deals "Deals" · deals/new "New transaction" · deals/[id] "Deal" · deals/[id]/calendar "Deal calendar" · deals/[id]/documents "Deal documents" · deals/[id]/receipts "Deal receipts" · deals/[id]/repairs "Repair items" · deals/[id]/repairs/[draftId] "Repair list" · deals/[id]/repairs/[draftId]/bids "Repair bids" · deals/[id]/repairs/response/[responseId] "Repair response" · featured "Featured listings" · leads "Leads" · leads/[id] "Lead" · listings "Our listings" · listings/[key]/kit "Listing kit" · listings/[key]/kit/[id]/flyer "Flyer" · login "Sign in" · members "Members" · members/[id] "Member" · members/deletions "Deletion requests" · messages "Member messages" · messages/[memberId] "Conversation" · mls "MLS sync" · more "More" · open-houses "Open houses" · presentations "Presentations" · presentations/[id] "Presentation" · presentations/[id]/print "Print presentation" · profile "My profile" · reports "Seller weekly reports" · reports/[dealId] "Seller weekly report" · settings "Settings" · stats "Market stats" · vendors "Vendors".

- [ ] **Step 1: Write the failing tests** (the same shape in both apps; the console's lists `["demo"]` as untitled, the portal's `[""]`, i.e. `/my` itself)

```ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const APP = fileURLToPath(new URL("../app/my", import.meta.url)); // console: "../app"
const UNTITLED = [""]; // console: ["demo"]
function* pages(dir: string): Generator<string> {
  for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) yield* pages(p); else if (n === "page.tsx") yield p; }
}
const TITLE = /export const metadata(?::\s*Metadata)?\s*=\s*\{\s*title:\s*"([^"{}$`]+)"\s*\}/;

describe("page titles (redesign stage 5)", () => {
  it("the layout sets the pattern", () => {
    expect(readFileSync(join(APP, "layout.tsx"), "utf8")).toMatch(/template:\s*"%s \| My portal \| Vabrato"/); // console: "%s \| Vabrato Console"
  });
  it("every page names itself in fixed words; never a name, an address or a reading", () => {
    const wrong: string[] = [];
    for (const f of pages(APP)) {
      const route = relative(APP, f).replace(/\\/g, "/").replace(/\/?page\.tsx$/, "");
      const src = readFileSync(f, "utf8");
      if (UNTITLED.includes(route)) { if (/export const metadata|generateMetadata/.test(src)) wrong.push(`${route || "/"}: must keep the default`); continue; }
      if (/generateMetadata/.test(src) || !TITLE.test(src)) wrong.push(route);
    }
    expect(wrong).toEqual([]);
  });
});
```

- [ ] **Step 2: Run to see them fail**

Run: `pnpm --filter @vabrato/web exec vitest run src/__tests__/titles.test.ts && pnpm --filter @vabrato/va exec vitest run src/components/titles.test.ts`
Expected: FAIL (no template; every page listed).

- [ ] **Step 3: Implement:** the two layouts' `title` becomes `{ template, default }`; each page gets its line from the lists above, after its imports. Pages marked `"use client"` cannot export metadata: none are today (checked while planning); if one appears, it gets a `layout.tsx` beside it carrying the title.

- [ ] **Step 4: Run everything**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src apps/va/src
git commit -m "portal and console: a title for every page in the browser tab"
```

### Task 2: Messages as a chat

**Files:**
- Create: `apps/web/src/member/live.ts` (pure, tested), `apps/web/src/member/components/ChatLog.tsx` (client), `apps/web/src/member/components/LiveRefresh.tsx` (client)
- Modify: `apps/web/src/app/my/messages/page.tsx`
- Test: `apps/web/src/member/live.test.ts`, `apps/web/src/__tests__/guards.test.ts`

**Interfaces:**
- Produces:
  - `startLiveRefresh(refresh: () => void, env: { every: number; doc: EventTarget & { visibilityState: string }; win: EventTarget; setInterval: typeof setInterval; clearInterval: typeof clearInterval; now?: () => number }): () => void` (refreshes every `every` ms while `visibilityState === "visible"`, and on the window's `focus` and the document's `visibilitychange` to visible; never twice within 2 000 ms, since coming back to a tab fires both; the returned function removes everything)
  - `nearBottom(el: { scrollTop: number; clientHeight: number; scrollHeight: number }, slack?: number): boolean` (`slack` 80 px)
  - `newestFirstToChat<T extends { created_at: string }>(rows: T[]): T[]` (a page read newest first, shown oldest first)
  - `<LiveRefresh every={30_000} />`, `<ChatLog label="Messages, oldest first" count={n}>{children}</ChatLog>`

- [ ] **Step 1: Write the failing tests**

```ts
// live.test.ts
import { describe, expect, it, vi } from "vitest";
import { nearBottom, newestFirstToChat, startLiveRefresh } from "./live";

const fakeDoc = () => Object.assign(new EventTarget(), { visibilityState: "visible" });

describe("live chat helpers (redesign stage 5)", () => {
  it("refreshes on a timer only while the page is in view, and when the member comes back", () => {
    vi.useFakeTimers();
    const doc = fakeDoc(), win = new EventTarget(), refresh = vi.fn();
    const stop = startLiveRefresh(refresh, { every: 30_000, doc, win, setInterval, clearInterval, now: Date.now });
    vi.advanceTimersByTime(30_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    doc.visibilityState = "hidden";
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    win.dispatchEvent(new Event("focus")); // the same return: one refresh, not two
    expect(refresh).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(5_000);
    win.dispatchEvent(new Event("focus"));
    expect(refresh).toHaveBeenCalledTimes(3);
    stop();
    vi.advanceTimersByTime(90_000);
    win.dispatchEvent(new Event("focus"));
    expect(refresh).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });
  it("keeps following the conversation only when the member is at the newest message", () => {
    expect(nearBottom({ scrollTop: 920, clientHeight: 400, scrollHeight: 1380 })).toBe(true);
    expect(nearBottom({ scrollTop: 200, clientHeight: 400, scrollHeight: 1380 })).toBe(false);
  });
  it("shows the newest page oldest first", () => {
    expect(newestFirstToChat([{ created_at: "3" }, { created_at: "2" }, { created_at: "1" }]).map((m) => m.created_at)).toEqual(["1", "2", "3"]);
  });
});
```

```ts
// guards.test.ts: a new describe("redesign stage 5") block with its own
// const read = (p: string) => readFileSync(join(SRC, p), "utf8"); as the file's other blocks have
it("Messages works as a chat (redesign stage 5)", () => {
  const page = read("app/my/messages/page.tsx");
  expect(page).toMatch(/order\("created_at", \{ ascending: false \}\)\.limit\(200\)/); // the newest 200
  expect(page).toMatch(/newestFirstToChat\(/);
  expect(page).toMatch(/!m\.read_at/); // marks read only when one from the team is unread
  expect(page).toMatch(/<LiveRefresh every=\{30_000\}/);
  expect(page).toMatch(/<ChatLog\b/);
  expect(page.indexOf("<WiringBanner")).toBeLessThan(page.indexOf("<ChatLog")); // the banner stays above
  expect(page).toMatch(/sticky bottom-\[calc\(4rem\+env\(safe-area-inset-bottom\)\)\] md:bottom-0/); // the box to write in stays above the tab bar
});
```

- [ ] **Step 2: Run to see them fail**

Run: `pnpm --filter @vabrato/web exec vitest run src/member/live.test.ts src/__tests__/guards.test.ts`
Expected: FAIL (module and guard).

- [ ] **Step 3: Implement.**
  - `live.ts` as the Interfaces say. `LiveRefresh` calls `startLiveRefresh(() => router.refresh(), { every, doc: document, win: window, setInterval, clearInterval })` in an effect and renders nothing. `router.refresh()` keeps client state, so a message being typed in `MessageForm` stays.
  - `ChatLog`: a `div role="log" tabIndex={0} aria-label={label}` with `max-h-[min(60vh,560px)] overflow-y-auto` and the inside focus ring (`focusLightInset`); on mount it scrolls to the bottom; when `count` grows it scrolls to the bottom only if `nearBottom` was true before the new messages arrived (kept in a ref, updated on scroll).
  - The page: select `id, sender_id, body, created_at, read_at` ordered newest first, `limit(200)`, then `newestFirstToChat`; call `mark_messages_read` only when `messages.some((m) => m.sender_id !== profile.id && !m.read_at)`; the `ol` goes inside `ChatLog`; `MessageForm` sits in a `div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 border-t border-line bg-white pt-4"`; `<LiveRefresh every={30_000} />` at the end. With 200 messages a muted line above the log says "Showing the latest 200 messages."

- [ ] **Step 4: Run everything**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src
git commit -m "portal: Messages as a chat (newest 200, opens at the newest, box stays on screen, refreshes itself)"
```

### After Task 2: PR 1

- [ ] Browser walk against the local stand-in (scratch, `/tmp`): every portal and console page's tab title (seller, buyer, both, owner); Messages with 3 and with 230 made-up messages at 320, 390, 1440 px and 200% text: opens at the newest, the box to write in stays above the tab bar and never covers the focused element, axe clean apart from the known avatar finding, a refresh while typing keeps the text, a new staff message appears within 30 seconds and does not pull a member reading older messages down; `/demo` 404 with the default title.
- [ ] Screenshots in `docs/screenshots/redesign-5/` (Messages before and after, phone and computer; fictional data).
- [ ] `docs/STATUS.md`: stage 4 marked live (merged as `e3a6686`), a stage 5 section with PR 1.
- [ ] Final review of PR 1's branch; `pnpm typecheck && pnpm lint && pnpm test` on its tip; open PR 1 ("Redesign stage 5, part 1: page titles and Messages as a chat").

---

## PR 2: the set-aside fixes, the console's icon, mockups (`feat/smaller-fixes`, from PR 1's tip)

### Task 3: Price history on a phone, shorter page headers

**Files:**
- Modify: `apps/web/src/member/components/PriceHistory.tsx`, `packages/ui/src/web/portal/AppShell.tsx`
- Test: `apps/web/src/__tests__/guards.test.ts`, `packages/ui/src/web/portal/app-shell.test.tsx`

- [ ] **Step 1: Write the failing tests**

```ts
// guards.test.ts
it("the price history scrolls in its own region on a phone (redesign stage 5)", () => {
  const src = read("member/components/PriceHistory.tsx");
  expect(src.slice(src.indexOf("function History"))).toMatch(/<div className="mt-4 overflow-x-auto[^"]*" tabIndex=\{0\} role="region" aria-label="Price and sale history"/);
});
```

```tsx
// app-shell.test.tsx
it("keeps the page title short on a phone", () => {
  render(<AppShell {...base} variant="top" eyebrow="E">body</AppShell>);
  const h1 = screen.getByRole("heading", { level: 1 });
  expect(h1.className).toMatch(/\btext-subhead-lg\b/);
  expect(h1.className).toMatch(/\bmd:text-display-sm\b/);
  expect(h1.closest("[data-page-header] > div")!.className).toMatch(/\bpy-3\b.*\bmd:py-5\b/);
});
```

- [ ] **Step 2: Run to see them fail** — `pnpm --filter @vabrato/web exec vitest run src/__tests__/guards.test.ts && pnpm --filter @vabrato/ui exec vitest run src/web/portal/app-shell.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement:** wrap the real history table (`mt-4` moves to the wrapper; the table keeps `min-w-[420px]`); in `AppShell`'s title block `py-4` becomes `py-3` and the `h1` takes `text-subhead-lg md:text-display-sm`.
- [ ] **Step 4: Run everything** — `pnpm typecheck && pnpm lint && pnpm test` — Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -am "portal: price history scrolls on a phone; shorter page headers below tablet width"`

### Task 4: The avatar's spoken name, and initials in one place

**Files:**
- Modify: `packages/ui/src/web/portal/Avatar.tsx` (gains `initials()`), `apps/web/src/member/nav.ts`, `apps/web/src/member/frame.ts`, `apps/web/src/member/components/AgentContactCard.tsx`, `apps/va/src/lib/nav.ts`, `apps/va/src/components/console-shell.tsx`, the two apps' `nav.test.ts`
- Test: `packages/ui/src/web/portal/avatar.test.tsx`, `apps/web/src/__tests__/guards.test.ts`

**Interfaces:**
- Produces: `initials(name: string, email: string): string` exported from `@vabrato/ui/web` (the apps' copies are deleted, their tests move here).

- [ ] **Step 1: Write the failing tests**

```tsx
// avatar.test.tsx
it("its spoken name starts with the initials it shows (WCAG 2.5.3)", () => {
  render(<AvatarLink initials="OO" label="My profile, signed in as Olive Owner" href="/profile" />);
  expect(screen.getByRole("link")).toHaveAccessibleName("OO, My profile, signed in as Olive Owner");
});
it("initials: first and last name, else the one name, else the email", () => {
  expect(initials("Jordan Lee Example", "j@example.test")).toBe("JE");
  expect(initials("Casey", "c@example.test")).toBe("C");
  expect(initials("  ", "pat@example.test")).toBe("P");
});
```

```ts
// guards.test.ts
it("initials live in one place (redesign stage 5)", () => {
  for (const f of ["member/nav.ts", "../../va/src/lib/nav.ts"]) expect(read(f)).not.toMatch(/function initials/);
});
```

- [ ] **Step 2: Run to see them fail** — `pnpm --filter @vabrato/ui exec vitest run src/web/portal/avatar.test.tsx && pnpm --filter @vabrato/web exec vitest run src/__tests__/guards.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement:** `aria-label={`${initials}, ${label}`}`; `initials()` moves into `Avatar.tsx` unchanged; the apps import it from `@vabrato/ui/web`; the initials cases in the apps' `nav.test.ts` move to `avatar.test.tsx`.
- [ ] **Step 4: Run everything** — `pnpm typecheck && pnpm lint && pnpm test` — Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -am "ui: the avatar's spoken name starts with its initials; initials() in one place"`

### Task 5: The portal's footer, agent card and change list

**Files:**
- Modify: `apps/web/src/member/components/MemberShell.tsx`, `apps/web/src/member/components/AgentContactCard.tsx`, `apps/web/src/member/components/AlertFeed.tsx`
- Test: `apps/web/src/member/components/agent-contact-card.test.ts`, create `apps/web/src/member/components/alert-feed.test.ts`, `apps/web/src/__tests__/guards.test.ts`

**Interfaces:**
- Produces: `AgentContactCard({ agent, supabaseUrl?, showMessage? = true })`; `MemberShell` passes `showMessage={current !== "messages"}`.

- [ ] **Step 1: Write the failing tests** (`renderToStaticMarkup`, as the existing card test does)

```ts
// agent-contact-card.test.ts (the file's agent, DB and MESSAGE)
it("has no Message button on the Messages page", () => {
  expect(renderToStaticMarkup(createElement(AgentContactCard, { agent, supabaseUrl: DB, showMessage: false }))).not.toMatch(MESSAGE);
});
// alert-feed.test.ts
it("marks another broker's listing with the IDX mark, and its link is at least 24 px tall", () => {
  const html = renderToStaticMarkup(createElement(AlertFeed, { items: [ITEM_OTHER_BROKER], emptyText: "" }));
  expect(html).toMatch(/aria-label="IDX listing"/);
  expect(html).toMatch(/Listing courtesy of Sample Realty \(fictional\)/);
  expect(html).toMatch(/<a href="\/listing\/[^"]+" class="[^"]*min-h-\[24px\]/);
});
// guards.test.ts
it("the portal footer's Privacy and Terms links are at least 24 px tall", () => {
  const shell = read("member/components/MemberShell.tsx");
  for (const href of ["/privacy", "/terms"]) expect(shell).toMatch(new RegExp(`href="${href}" className="[^"]*min-h-\\[24px\\]`));
  expect(shell).toMatch(/showMessage=\{current !== "messages"\}/);
});
```

(`ITEM_OTHER_BROKER` is a `FeedItem` with `broker: "Sample Realty (fictional)"` and `href: "/listing/FX-001/12-fictional-ave-belmont"`. The guard goes in the stage 5 `describe` block of Task 2.)

- [ ] **Step 2: Run to see them fail** — `pnpm --filter @vabrato/web exec vitest run src/member/components src/__tests__/guards.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement:** footer links `inline-flex min-h-[24px] items-center underline`; the card hides its Message button when `showMessage` is false; `AlertFeed` puts `<IdxIcon />` before "Listing courtesy of …" (in a `flex flex-wrap items-center gap-x-2` caption line) and its title link gets `inline-flex min-h-[24px] items-center`.
- [ ] **Step 4: Run everything** — `pnpm typecheck && pnpm lint && pnpm test` — Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -am "portal: footer links 24 px, no Message button on Messages, IDX mark in What changed"`

### Task 6: Loading placeholder, the phone-only menu request, the console's icon

**Files:**
- Create: `apps/web/src/member/components/PortalLoading.tsx` (moved from `app/my/loading.tsx`), a `loading.tsx` re-export in each framed `app/my/<section>/`, `apps/va/src/app/icon.svg` (a copy of `apps/web/src/app/icon.svg`)
- Delete: `apps/web/src/app/my/loading.tsx`
- Modify: `apps/web/src/member/components/MemberTabBar.tsx`
- Test: `apps/web/src/__tests__/guards.test.ts`, `apps/va/src/components/shell.guard.test.ts`

**Interfaces:**
- Produces: `PortalLoading` (unchanged markup); `usePhoneWidth(): boolean` inside `MemberTabBar.tsx` (`matchMedia("(max-width: 767px)")`, follows `change`).

- [ ] **Step 1: Write the failing tests**

```ts
// guards.test.ts (apps/web)
it("the loading placeholder only where the frame is (redesign stage 5)", () => {
  const my = join(SRC, "app/my");
  expect(existsSync(join(my, "loading.tsx"))).toBe(false); // /my only redirects
  expect(existsSync(join(my, "welcome/loading.tsx"))).toBe(false); // no frame there
  const missing = readdirSync(my).filter((n) => statSync(join(my, n)).isDirectory() && [...files(join(my, n))].some((f) => f.endsWith("page.tsx") && /<MemberShell\b/.test(readFileSync(f, "utf8"))))
    .filter((n) => !/PortalLoading as default/.test(existsSync(join(my, n, "loading.tsx")) ? readFileSync(join(my, n, "loading.tsx"), "utf8") : ""));
  expect(missing).toEqual([]);
});
it("the tab bar on search and listing pages asks for the menu only on a phone", () => {
  const bar = read("member/components/MemberTabBar.tsx");
  expect(bar).toMatch(/matchMedia\("\(max-width: 767px\)"\)/);
  expect(bar).toMatch(/enabled: signedIn === true && onPage && phone/);
});
// shell.guard.test.ts (apps/va)
it("the console has the website's icon", () => {
  expect(read("app/icon.svg")).toBe(readFileSync(join(SRC, "../../web/src/app/icon.svg"), "utf8"));
});
```

(`files`, `SRC` and the stage 5 block's `read` as the file defines them; the console file's `read` and `SRC` are module-level.)

- [ ] **Step 2: Run to see them fail** — `pnpm --filter @vabrato/web exec vitest run src/__tests__/guards.test.ts && pnpm --filter @vabrato/va exec vitest run src/components/shell.guard.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement:** move the placeholder; one-line `loading.tsx` re-exports in each framed section (`export { PortalLoading as default } from "@/member/components/PortalLoading";`); `usePhoneWidth` starts `false` and reads the media query in an effect (no server/client mismatch); copy the icon. Check that the console's middleware lets `/icon.svg` through signed out (it already excludes static files; if not, add it to the matcher's exclusions).
- [ ] **Step 4: Run everything** — `pnpm typecheck && pnpm lint && pnpm test` — Expected: PASS.
- [ ] **Step 5: Commit** — `git add -A apps && git commit -m "portal: loading placeholder only on framed pages; menu request only on phones. console: the icon"`

### Task 7: MLS-safe mockups of the new screens

**Files:**
- Create: `docs/mockups/12-menu.jpg`, `13-seller-home.jpg`, `14-buyer-home.jpg`, `15-console-today.jpg`
- Modify: `docs/mockups/README.md`

- [ ] **Step 1:** Cut the "after" halves (phone and computer) from `docs/screenshots/redesign-1/` to `redesign-4/` with a scratch script in `/tmp` (never committed); JPEG quality 82; at most 1600 px wide.
- [ ] **Step 2:** In the README: four table rows; the "Frame replaced" note says 12 to 15 are now the reference for those screens, and 05 to 07 for the rest of each page only.
- [ ] **Step 3:** Look at each picture: fictional names and addresses only, drawn house pictures, no real listing photo. Then commit: `git add docs/mockups && git commit -m "docs: MLS-safe mockups of the redesigned screens"`

---

## After the last task: PR 2

- [ ] Browser walk against the local stand-in: the price history on a listing at 320 px (scrolls in its region), page headers at 320 and 390 px, the avatar (axe clean, so the known finding is gone), footer links 24 px, no Message button on Messages, What changed with the IDX mark, `/my` and `/my/welcome` redirect with no placeholder, a framed section still shows it, search on a computer makes no `/api/my/nav` request and on a phone does, the console's icon (no 404); 320, 390, 1440 px and 200% text, no console errors.
- [ ] Screenshots in `docs/screenshots/redesign-5/` (added to PR 1's).
- [ ] `docs/STATUS.md`: stage 5 PR 2; the redesign's leftovers list emptied or carried forward by name.
- [ ] Final review; `pnpm typecheck && pnpm lint && pnpm test` on the tip; open PR 2 ("Redesign stage 5, part 2: smaller fixes, icon, mockups") against `feat/titles-chat`, retargeted to `main` once PR 1 is merged. Merge each only on the owner's OK, PR 1 first. After each merge: both production builds ready, CI green, no runtime errors; signed out, `/my` and the console still go to sign-in, `/demo` stays 404.
