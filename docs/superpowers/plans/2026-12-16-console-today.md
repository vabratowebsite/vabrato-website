# Console Today and lists (redesign stage 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the staff console's Today screen so it answers "what needs me now": a navy band with four linked numbers, "Needs you today" (most urgent first), "Closing soon", open houses this week, then the existing panels. Make the leads list readable on a phone, the deal tabs one scrolling row, and "Done" and "Delete" real buttons. Count "today" in California across the console.

**Architecture:** Pure helpers in `apps/va/src/lib/today.ts` and `apps/va/src/lib/leads.ts` turn rows into display values (tested without a database). `todayISO` in `packages/lib` becomes Pacific time. `ConsoleShell` gains a `hero` prop (as `MemberShell` did in stage 2) and Today reuses stage 3's `PortalBand` and `StatLinks`. The page fetches and arranges.

**Tech Stack:** Next.js 15 App Router, React 19 server components, Tailwind with the `@vabrato/ui` preset, Vitest (node) in `apps/va` and `packages/lib`.

**Spec:** `docs/superpowers/specs/2026-12-16-portal-console-redesign-design.md` (sections "Console Today" and "Console lists below `md`"; Task 0 records the rulings below).

## Global Constraints

- `pnpm typecheck`, `pnpm lint` and `pnpm test` pass before the PR is marked ready (CI runs all three).
- No migrations, no RLS or policy changes, no new dependencies, no new colour tokens. Every query runs as the signed-in staff member (RLS decides what each person sees, as today).
- Test deals keep their "Test deal" mark wherever they show.
- `ConsoleShell` keeps its props; `hero` is new and optional. The console's other pages change only where Task 4 names them.
- No real client details, addresses or listing data in the diff, tests or screenshots: `(sample)` names and addresses.
- WCAG 2.2 AA: targets at least 24 px (rows and buttons 44 px); text contrast at least 4.5:1; no information by colour alone; usable at 320 px and at 200% text.
- One PR (`feat/console-today`, "Redesign stage 4: console Today and lists"). Merged only after the owner's OK; merging `main` deploys production.

## Rulings against the spec (made while planning)

1. **"Today" is California's date everywhere in the console.** `todayISO()` (used for days to close, overdue tasks, receipt dates and seller email dates) reads the server's clock, which is UTC on Vercel: from 4 PM (5 PM in summer) Pacific it already says tomorrow. This was found in stage 1 and left for later; Closing soon depends on it, so it is fixed here. Cost: none found; nothing in the console wants UTC dates.
2. **What "Needs you today" holds, in this order:** to-dos past due (oldest first), new leads (waiting longest first), member threads waiting on a reply (waiting longest first), to-dos due today. At most 8 rows, then "N more" with links to Leads and Messages. Cost: a ninth item is one tap away.
3. **"Later this week"** keeps the rest of today's 7-day to-do list (due in the next 7 days, and undated), with its Done and Delete buttons, so nothing the current panel shows is lost. Cost: none.
4. **Closing soon** lists active deals whose close of escrow is within 14 days, and also those whose date has passed but are still active (late), first and marked in red. Cost: none.
5. **One window for open houses:** our own listings' open houses in the next 7 days, for both the number and the list ("Open houses this week", not "This weekend"). Cost: the label differs from the mockup.
6. **Rows, not photo cards, in the console.** Closing soon and open houses are text rows; the mockup's photos would need MLS photo handling the console does not have. Cost: less visual.
7. **The "Newest leads" table leaves Today:** new leads are in Needs you today and all leads are one tap away. The routing line ("New leads go to …", "Routing settings") moves to Automations. Cost: older non-new leads no longer show on Today.
8. **Missing documents shows counts per sale** ("3 of 12 missing"); the names stay on the sale's Documents tab. Cost: one tap to see which.
9. **Leads list:** a table from tablet width up, cards below it, both from one view helper. Cost: none.
10. **Done and Delete** become small outlined buttons, 44 px tall, with space between; Delete keeps its confirmation. Cost: none.

## Review Focus

- Between 4 PM and midnight Pacific: days to close, overdue and Closing soon still count California's date. Pinned in Task 1.
- A staff reply, or a thread already read, never counts as waiting. Pinned in Task 2.
- A deal past its close date but still active shows in Closing soon, first. Pinned in Task 2.
- Nothing needs you, or the to-do table is missing (0035 not applied): Today still renders, with an empty-state line. Pinned in Task 2 (empty input) and the browser walk.
- 320 px and 200% text: the band's numbers wrap two by two; the leads cards and the one-row deal tabs do not widen the page. Checked in the browser walk after the last task.

---

### Task 0: Record the rulings in the spec

**Files:**
- Modify: `docs/superpowers/specs/2026-12-16-portal-console-redesign-design.md` ("Console Today", "Console lists below `md`", the Stages line)

- [ ] **Step 1:** Add rulings 1 to 10 under the two sections, marked "(revised for the stage 4 plan, 2026-12-16)", and name this plan in the Stages line.
- [ ] **Step 2: Commit**

```bash
git add docs/superpowers
git commit -m "docs: stage 4 plan (console Today and lists); spec revised with its rulings"
```

### Task 1: California's "today"

**Files:**
- Modify: `packages/lib/src/format.ts`
- Test: `packages/lib/src/__tests__/format.test.ts`

**Interfaces:**
- Produces: `todayISO(now?: Date): string` (YYYY-MM-DD in America/Los_Angeles). Callers keep calling `todayISO()`.

- [ ] **Step 1: Write the failing test** (replace the "returns a valid ISO date" test)

```ts
it("todayISO is the date in California, not the server's", () => {
  expect(todayISO(new Date("2026-12-17T03:00:00Z"))).toBe("2026-12-16"); // 7 PM PST
  expect(todayISO(new Date("2026-12-17T09:00:00Z"))).toBe("2026-12-17"); // 1 AM PST
  expect(todayISO(new Date("2026-07-05T06:30:00Z"))).toBe("2026-07-04"); // 11:30 PM PDT
  expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});
```

- [ ] **Step 2: Run to see it fail**

Run: `pnpm --filter @vabrato/lib exec vitest run src/__tests__/format.test.ts`
Expected: FAIL on the first expectation (the container runs in UTC: "2026-12-17").

- [ ] **Step 3: Implement** with `Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(now)`.

- [ ] **Step 4: Run to see it pass**, then the console's tests (they call `todayISO()` through `dueState` and the receipt schema).

Run: `pnpm --filter @vabrato/lib exec vitest run && pnpm --filter @vabrato/va exec vitest run`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/lib/src/format.ts packages/lib/src/__tests__/format.test.ts
git commit -m "lib: todayISO is California's date (days to close, overdue, receipts, seller emails)"
```

### Task 2: Today helpers

**Files:**
- Modify: `apps/va/src/lib/today.ts`
- Test: `apps/va/src/lib/today.test.ts`

**Interfaces:**
- Consumes: `TodoView` (`./todos`), `computeCoe`, `fmtShort`, `diffDays` (`@vabrato/lib`), the file's own `fmtWhen`, `leadKindLabel`, `shortName`.
- Produces:
  - `interface Thread { memberId: string; name: string; role: string; count: number; since: string }` (`since` = the oldest unread message)
  - `waitingThreads(rows: { member_id: string; sender_id: string; created_at: string }[], people: Map<string, { name: string; role: string }>): Thread[]` (only messages the member sent; oldest first)
  - `interface NeedsItem { key: string; label: string; tone: "red" | "gold" | "navy"; title: string; detail: string; href: string }`
  - `needsYouToday(input: { todos: TodoView[]; leads: { id: string; kind: string; name: string | null; email: string; created_at: string }[]; threads: Thread[]; today: string; now?: Date }, max?: number): { items: NeedsItem[]; more: number; laterThisWeek: TodoView[] }` (`max` 8)
  - `interface ClosingRow { id: string; href: string; address: string; isTest: boolean; coeText: string; days: number; late: boolean; countText: string }` (`countText`: "today", "1 day", "9 days", "1 day ago", "9 days ago")
  - `closingSoon(deals: { id: string; address: string; ratification_date: string; days_to_close: number; is_test: boolean }[], today: string, within?: number): ClosingRow[]` (`within` 14)
  - `openHousesWithin(events: { open_house_key: string; listing_key: string; start_time: string | null; end_time: string | null; address: string | null }[], now: Date, days?: number): { key: string; title: string; when: string }[]` (`days` 7)

- [ ] **Step 1: Write the failing tests** (append; `NOW` is the file's 12:00 PM Pacific on 2026-11-11)

```ts
import { closingSoon, needsYouToday, openHousesWithin, waitingThreads } from "./today";

const todo = (id: string, due_date: string | null, overdue: boolean) => ({ id, title: `To-do ${id}`, due_date, dueText: due_date, overdue, source: "manual", where: { href: `/deals/${id}`, label: `${id} Sample St (sample)` } });

describe("Today, stage 4", () => {
  it("counts only messages a member sent, oldest waiting first", () => {
    const people = new Map([["m1", { name: "Pat Member (sample)", role: "buyer" }], ["m2", { name: "Lee Member (sample)", role: "seller" }]]);
    const threads = waitingThreads(
      [
        { member_id: "m1", sender_id: "m1", created_at: "2026-11-11T18:00:00Z" },
        { member_id: "m1", sender_id: "m1", created_at: "2026-11-11T17:00:00Z" },
        { member_id: "m1", sender_id: "staff", created_at: "2026-11-11T19:00:00Z" },
        { member_id: "m2", sender_id: "m2", created_at: "2026-11-10T17:00:00Z" },
      ],
      people,
    );
    expect(threads).toEqual([
      { memberId: "m2", name: "Lee Member (sample)", role: "seller", count: 1, since: "2026-11-10T17:00:00Z" },
      { memberId: "m1", name: "Pat Member (sample)", role: "buyer", count: 2, since: "2026-11-11T17:00:00Z" },
    ]);
  });

  it("puts overdue to-dos first, then new leads, waiting members, and to-dos due today", () => {
    const r = needsYouToday({
      todos: [todo("a", "2026-11-11", false), todo("b", "2026-11-09", true), todo("c", "2026-11-13", false), todo("d", null, false)],
      leads: [{ id: "L1", kind: "tour", name: "Jordan Lee", email: "j@example.test", created_at: "2026-11-11T17:40:00Z" }],
      threads: [{ memberId: "m2", name: "Lee Member (sample)", role: "seller", count: 1, since: "2026-11-10T17:00:00Z" }],
      today: "2026-11-11",
      now: NOW,
    });
    expect(r.items.map((i) => [i.label, i.title, i.href])).toEqual([
      ["Overdue", "To-do b", "/deals/b"],
      ["New lead", "Tour request from J. Lee", "/leads/L1"],
      ["Waiting on you", "Lee Member (sample) is waiting on a reply", "/messages/m2"],
      ["Due today", "To-do a", "/deals/a"],
    ]);
    expect(r.items[1]!.detail).toBe("Received 9:40 AM");
    expect(r.laterThisWeek.map((t) => t.id)).toEqual(["c", "d"]);
    expect(r.more).toBe(0);
  });

  it("shows at most eight and counts the rest; nothing at all is fine", () => {
    const leads = Array.from({ length: 11 }, (_, i) => ({ id: `L${i}`, kind: "contact", name: null, email: `p${i}@example.test`, created_at: `2026-11-1${i % 2}T17:00:00Z` }));
    const r = needsYouToday({ todos: [], leads, threads: [], today: "2026-11-11", now: NOW });
    expect([r.items.length, r.more]).toEqual([8, 3]);
    expect(needsYouToday({ todos: [], leads: [], threads: [], today: "2026-11-11", now: NOW })).toEqual({ items: [], more: 0, laterThisWeek: [] });
  });

  it("lists deals closing within 14 days, late ones first", () => {
    const deal = (id: string, ratification_date: string, days_to_close: number) => ({ id, address: `${id} Sample St (sample)`, ratification_date, days_to_close, is_test: id === "t" });
    // Checked against computeCoe: far → Dec 17, soon → Nov 20, late → Oct 31 rolled to Mon Nov 2, t → Nov 12.
    const rows = closingSoon([deal("far", "2026-11-02", 45), deal("soon", "2026-10-20", 31), deal("late", "2026-10-01", 30), deal("t", "2026-10-14", 28)], "2026-11-11");
    expect(rows.map((r) => [r.id, r.days, r.late, r.countText])).toEqual([
      ["late", -9, true, "9 days ago"],
      ["t", 1, false, "1 day"],
      ["soon", 9, false, "9 days"],
    ]);
    expect(rows[1]).toMatchObject({ href: "/deals/t", isTest: true, coeText: "Thu, Nov 12" });
    expect(closingSoon([deal("x", "2026-10-14", 28)], "2026-11-12")[0]!.countText).toBe("today");
  });

  it("keeps open houses in the next seven days, earliest first", () => {
    const ev = (k: string, start: string | null) => ({ open_house_key: k, listing_key: `FX-${k}`, start_time: start, end_time: null, address: `${k} Sample Way (sample)` });
    const rows = openHousesWithin([ev("b", "2026-11-15T21:00:00Z"), ev("a", "2026-11-12T01:00:00Z"), ev("old", "2026-11-10T21:00:00Z"), ev("far", "2026-11-25T21:00:00Z"), ev("none", null)], NOW);
    expect(rows.map((r) => r.key)).toEqual(["a", "b"]);
    expect(rows[1]!.when).toBe("Sun, Nov 15, 1:00 PM");
  });
});
```

- [ ] **Step 2: Run to see the tests fail**

Run: `pnpm --filter @vabrato/va exec vitest run src/lib/today.test.ts`
Expected: FAIL, the new exports do not exist.

- [ ] **Step 3: Implement the five exports.** `needsYouToday` splits to-dos into overdue (`overdue`), due today (`due_date === today`) and the rest (`laterThisWeek`, keeping their order); new leads oldest first with title `${leadKindLabel(kind)} from ${shortName(name, email)}` and detail `Received ${fmtWhen(created_at, now)}`; threads with title `${name} is waiting on a reply` and detail `${count} unread since ${fmtWhen(since, now)}`; to-do details `${overdue ? "Was due" : "Due today"}` plus the place. Labels and tones: Overdue red, New lead navy, Waiting on you gold, Due today gold. `closingSoon` keeps active-deal rows with `days = diffDays(today, coe) <= within`, late (`days < 0`) first, then by date. `openHousesWithin` keeps `now <= start < now + days`, formatted like the Open houses page (`weekday short, month short, day, hour, minute`, Pacific).

- [ ] **Step 4: Run to see them pass**

Run: `pnpm --filter @vabrato/va exec vitest run src/lib`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/va/src/lib/today.ts apps/va/src/lib/today.test.ts
git commit -m "console: Today helpers (needs you today, waiting threads, closing soon, open houses this week)"
```

### Task 3: The Today page

**Files:**
- Modify: `apps/va/src/components/console-shell.tsx` (`hero?: ReactNode` → `AppShell` `header`), `apps/va/src/app/(today)/page.tsx`
- Test: `apps/va/src/components/shell.guard.test.ts`

**Interfaces:**
- Consumes: Task 2; `PortalBand`, `StatLinks` (`@vabrato/ui/web`); `todosForToday`, `loadMissing`, `feedRows`, `aiFeaturesOn`, `BriefingPanel`, `TodoList`.

- [ ] **Step 1: Write the failing guard**

```ts
it("Today leads with the band and what needs you (redesign stage 4)", () => {
  const page = read("app/(today)/page.tsx");
  expect(read("components/console-shell.tsx")).toMatch(/header=\{hero\}/);
  expect(page).toMatch(/hero=\{\s*<PortalBand\b/);
  const at = (s: string) => page.indexOf(s);
  for (const [a, b] of [["needsYouToday(", "closingSoon("], ['title="Needs you today"', 'title="Closing soon"'], ['title="Closing soon"', 'title="Open houses this week"'], ['title="Open houses this week"', "Missing documents"]]) expect(at(a)).toBeLessThan(at(b));
  expect(page).not.toMatch(/Newest leads/);
  expect(page).toMatch(/Routing settings/); // the routing line moved, not lost
});
```

- [ ] **Step 2: Run to see it fail**

Run: `pnpm --filter @vabrato/va exec vitest run src/components/shell.guard.test.ts`
Expected: FAIL (no `hero` yet).

- [ ] **Step 3: Add `hero` to `ConsoleShell` and rewrite Today.** Data: the existing reads, minus "newest leads", plus new leads (`leads`, `status = new`, oldest first, 20), unread messages (`messages`: `member_id, sender_id, created_at` where `read_at` is null, 500, the same read as the shell's badge) and those members' names and roles from `profiles`, active deals with `ratification_date, days_to_close, is_test`, and our own open houses from now (as the Open houses page reads them, with `data->>UnparsedAddress`). Layout:
  1. `hero` = `PortalBand` (eyebrow `Agent console · <weekday, Mon D in Pacific>`, title "Today") with `StatLinks` tone dark: New leads → `/leads` (highlight above 0), Unread messages → `/messages` (highlight above 0), Active deals → `/deals`, Open houses → `/open-houses`.
  2. "Your briefing" (unchanged, behind its flag).
  3. "Needs you today": 44 px rows (a `Pill` with the label, the title as the row's link, the detail); "N more" with links to Leads and Messages; empty: "Nothing needs you right now."
  4. "Later this week" (`TodoList`, `laterThisWeek`) when the to-do table is ready and the list is not empty.
  5. "Closing soon" (action "All deals"): rows with the address link, "Test deal" mark, and "Closes Thu, Nov 12 · 1 day" or, in red with a "Late" pill, "Close of escrow was Mon, Nov 2 · 9 days ago". Empty: "No deals close in the next 14 days."
  6. "Open houses this week" (action "Open houses"): rows with the address and time; empty line otherwise.
  7. Missing documents (counts per sale), MLS feed, Automations (with the routing line) as today.
  8. "Last 30 days": KPI tiles Members, Tour requests, Median first reply.

- [ ] **Step 4: Run everything**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/va/src/components/console-shell.tsx "apps/va/src/app/(today)/page.tsx" apps/va/src/components/shell.guard.test.ts
git commit -m "console: Today on the band (numbers, needs you today, closing soon, open houses this week)"
```

### Task 4: Lists on a phone

**Files:**
- Modify: `apps/va/src/lib/leads.ts`, `apps/va/src/app/leads/page.tsx`, `apps/va/src/components/deal-shell.tsx`, `apps/va/src/components/calls.tsx` (`TodoList` only)
- Test: `apps/va/src/lib/leads.test.ts`, `apps/va/src/components/shell.guard.test.ts`

**Interfaces:**
- Produces: `leadView(l: { id: string; kind: string; name: string | null; email: string; site: string; status: string; created_at: string; assigned_to: string | null; first_reply_at: string | null; escalated_at: string | null }, me: string, owners: Map<string, string>, now?: Date): { id: string; href: string; name: string; kind: string; site: string; owner: string; received: string; status: { label: string; tone: "red" | "gold" | "outline" }; escalated: boolean }`

- [ ] **Step 1: Write the failing tests**

```ts
// leads.test.ts
it("gives the table and the phone cards the same view of a lead", () => {
  const base = { id: "L1", kind: "tour", name: "Jordan Lee", email: "j@example.test", site: "sancarloslife", status: "assigned", created_at: "2026-11-11T17:40:00Z", assigned_to: "me", first_reply_at: null, escalated_at: "2026-11-11T19:00:00Z" };
  const owners = new Map([["o1", "Viv Kelvin (sample)"]]);
  expect(leadView(base, "me", owners, new Date("2026-11-11T20:00:00Z"))).toEqual({
    id: "L1", href: "/leads/L1", name: "J. Lee", kind: "Tour request", site: "homes.sancarloslife.com", owner: "You",
    received: "9:40 AM", status: { label: "In progress", tone: "gold" }, escalated: true,
  });
  expect(leadView({ ...base, assigned_to: "o1", status: "new", site: "vabrato", escalated_at: null }, "me", owners).owner).toBe("Viv Kelvin (sample)");
  expect(leadView({ ...base, assigned_to: null, status: "closed" }, "me", owners)).toMatchObject({ owner: "Unassigned", status: { label: "Closed", tone: "outline" }, escalated: true });
});
```

```ts
// shell.guard.test.ts
it("lists work on a phone: lead cards, one row of deal tabs, real Done and Delete buttons (redesign stage 4)", () => {
  const leads = read("app/leads/page.tsx");
  expect(leads).toMatch(/leadView\(/);
  expect(leads).toMatch(/className="[^"]*\bhidden\b[^"]*\bmd:block\b/); // the table from tablet width up
  expect(leads).toMatch(/className="[^"]*\bmd:hidden\b/); // the cards below it
  const tabs = read("components/deal-shell.tsx");
  expect(tabs).toMatch(/aria-label="Deal sections" className="[^"]*\boverflow-x-auto\b/);
  expect(tabs).not.toMatch(/aria-label="Deal sections" className="[^"]*\bflex-wrap\b/);
  const todo = read("components/calls.tsx").slice(read("components/calls.tsx").indexOf("export function TodoList"));
  expect(todo).toMatch(/className=\{btnSmall\}[^>]*onClick=\{\(\) => run\(\(\) => setTodoDoneAction/);
  expect(todo).toMatch(/className=\{btnSmallDanger\}[^>]*onClick=\{\(\) => window\.confirm\(/);
});
```

- [ ] **Step 2: Run to see them fail**

Run: `pnpm --filter @vabrato/va exec vitest run src/lib/leads.test.ts src/components/shell.guard.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement.** `leadView` in `leads.ts` (uses `shortName`, `leadKindLabel`, `fmtWhen`, `STATUS_LABEL`; an unknown status shows as itself, outline). The leads page maps rows once through `leadView`, keeps the table in a `hidden md:block` wrapper, and renders the same views below `md` as a `ul` of cards (name link, kind, then site · owner · received, then the pills). `DealShell`'s tab `nav` becomes `flex overflow-x-auto` with `whitespace-nowrap` links (no `flex-wrap`). In `ui.ts`, `btnSmall` and `btnSmallDanger` (the secondary and danger buttons with `px-3`); `TodoList` uses them for Done and Delete with `gap-2`; Delete keeps `window.confirm`.

- [ ] **Step 4: Run everything**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/va/src
git commit -m "console: lead cards on a phone, one row of deal tabs, Done and Delete as buttons"
```

---

## After the last task

- [ ] Browser walk against the local stand-in (scratch tooling in `/tmp`, never committed), as a fictional staff member: new leads, unread member messages (and a staff reply that must not count), to-dos overdue, due today and later, active deals closing soon and one late, a test deal, open houses this week. Walk Today, Leads, a deal's tabs and a to-do list at 320, 390 and 1440 px and at 200% text. Expected: no sideways scroll, focus never covered, axe clean apart from the deferred avatar finding, no console errors; `/demo` still 404 while the demo link is off.
- [ ] Before-and-after screenshots (fictional data) in `docs/screenshots/redesign-4/`.
- [ ] Final whole-branch review, then `pnpm typecheck && pnpm lint && pnpm test` on the branch tip.
- [ ] `docs/STATUS.md`: stage 3 marked live (merged as `437b6b0`), and a stage 4 section (built, rulings, not live until merged).
- [ ] Open the PR; show the owner; merge only on her OK. After the merge: both production builds ready on the merge commit, CI green, no runtime errors; signed out, `console.vabrato.com` still goes to sign-in and `/demo` stays 404. The signed-in Today screen is the owner's look.
