# Portal and console redesign: design

Direction approved by the owner on 2026-12-16 ("Sure, do your improvements.
Look further for more improvements. Write it up as a design and build plan").
This file and the stage 1 plan wait for her approval before any product code.

The owner's copy of this design, in plain language, is the Claude doc
"Vabrato portals and console redesign: design and build plan". The mockup is
a private Claude design canvas (seven screens). The canvas uses the owner's
own listing photos and team headshots; none of that may enter this public
repo (see Constraints).

## Why

The owner asked for a simpler menu and "more branding, photos, colors" in the
buyer and seller portals and the staff console. A review of the code and of
the saved QA screenshots (`docs/screenshots/s5`, `s6`, `demo-walk`) found:

1. `PortalShell` stacks the whole sidebar above the page below `md`. At 390 px
   a buyer scrolls 720 px to reach the page, a seller 676 px, staff 1,255 px.
2. The menus are long and have no icons: 8 to 12 rows for a seller, up to 13
   for a buyer, up to 18 for `both`, 18 for staff.
3. Menu links are plain `<a>` elements, so every tap is a full page load, and
   neither `/my` nor the console has a `loading.tsx` or `error.tsx`.
4. Home screens do not lead with what matters. Seller: the wiring banner
   first, the countdown only as the page title. Buyer: three KPI tiles take
   350 px one per row; `TrackForm` is always open.
5. No photos; the portal and console draw the placeholder `Logo` wordmark
   while the public site uses `/brand/vabrato-logo.png`.
6. The agent card is a text box in the sidebar footer: no photo, no message
   button. `agent_profiles.photo_path` exists and is unused here.
7. Members can only sign out from the bottom of `/my/account`. `Avatar` is a
   `span`, not a control.
8. Console on a phone: the leads table clips its owner column, "Done" and
   "Delete" are adjacent text links, the five deal tabs wrap to two rows.
9. Only the two layouts export `metadata`, so every page has the same
   browser title.
10. Member messages render oldest first with the composer at the bottom and
    no refresh; a staff reply shows only after a reload.

## Goals

- On a phone, page content starts in the first screen on every page.
- One tap to each main screen; every destination that exists today stays
  reachable.
- Each home screen answers one question: seller "when do we close and what is
  next", buyer "where does each home stand and what changed", staff "what
  needs me today".
- Vabrato brand in the frame: the real logo, navy and gold, the fan from the
  logo, photos of the home and of the agent.
- In-app navigation without full page loads, with a loading state.
- WCAG 2.2 AA (GEN-4) throughout.

## Non-goals

- New features or data: no seller alerts, no offer deadline on tracked
  properties, sellers still cannot tick the sale's to-dos.
- Changes to public pages, sign-in, migrations, RLS policies or emails.
- Changes to the wording of `WiringBanner` or `BROKER_DISCLOSURE`.
- The Expo app (S7). It will reuse the same five-tab model.

## Anti-goals (it has failed if)

- any page reachable today cannot be reached;
- a listing photo or listing data shows without `MlsAttribution` (MLS-1), or
  another broker's listing shows without the IDX icon and listing broker
  (MLS-2);
- `WiringBanner` is missing from a money screen;
- a fixed bar covers content or the focused element (WCAG 2.4.11).

## Constraints

- CLAUDE.md and SPEC hard rules apply unchanged. The ones this work touches:
  wiring banner on money screens; MLS-1, MLS-2, MLS-4, MLS-7; FH-1; GEN-3
  (fictional test data); GEN-4; SEC-1/SEC-2 (no new member tables are
  planned; if a stage needs one, stop and ask).
- The repo is public. No real listing photos, addresses or client details in
  code, tests, fixtures or `docs/mockups`. Repo mockups use
  `ListingPhotoPlaceholder`-style stand-ins, as `docs/mockups/README.md` says.
- MLS photos stay unoptimized and come only through `resolveListingPhoto`
  (`apps/web/src/lib/photos.ts`, review item 8). Never bypass the display
  rules of the `listing_cards` RPC to get a photo.
- AI: the Ask Vabrato entry shows only when `memberAiStatus().on` is
  non-empty, as the menu row does today. AI labels are unchanged.
- No stack substitutions and no new dependencies. Icons are added to
  `packages/ui/src/web/icons.tsx` in the existing style.
- `docs/mockups/05`, `06` and `07` show a navy sidebar. This design replaces
  that frame by owner decision; `08-mobile-app.jpg` (five-tab bar) is the
  precedent. PR 1 adds a note to `docs/mockups/README.md` that the frame in
  05 to 07 is replaced by this design; stage 5 adds MLS-safe copies of the new
  screens.

## Approaches considered

- **A. Five tabs with More (chosen).** Bottom bar below `md`; at `md` and up
  a top bar for members and a short sidebar for staff. Fixes the phone
  problem, shortens every menu, matches the app mockup. Largest change;
  secondary pages are two taps away.
- **B. Keep the sidebar, collapse it behind a menu button below `md`.**
  Smallest change. Every destination becomes two taps on a phone and the long
  menu stays.
- **C. Tabs below `md` only, today's sidebar above.** Two navigation models
  to maintain; the long menu stays on computers.

Inside A, the frame is rebuilt **inside `MemberShell` and `ConsoleShell`**,
whose props stay the same, so the 21 member pages and 43 console pages are
not edited in stage 1. Moving the frame into `layout.tsx` (persistent frame,
client-side `usePathname` for the current tab) was considered and left for
later: it touches every page and changes where the role and flag queries run.

## Decisions

### Navigation model

Primary items (bottom bar below `md`; top bar at `md`+ for members):

| Role | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| seller | My sale `/my/seller` | Activity `/my/seller/performance` | Documents `/my/documents` | Messages `/my/messages` | More `/my/more` |
| buyer | Home `/my/buyer` | Search `/search` | Saved `/my/saved` | Messages | More |
| both | Buying `/my/buyer` | Selling `/my/seller` | Documents | Messages | More |
| staff (below `md`) | Today `/` | Leads `/leads` | Deals `/deals` | Messages `/messages` | More `/more` |

Staff sidebar at `md`+ (8 rows): Today, Leads, Members `/members`, Messages,
Listings `/listings`, Deals `/deals`, Reports `/reports`, Website `/content`.

**Sections** are a row of links under the page header (`SectionTabs`), shown
when the current page belongs to a section with two or more visible pages:

| Section | Pages |
|---|---|
| Saved (members) | Homes `/my/saved`, Searches `/my/searches`, Compare `/my/compare` |
| Ask Vabrato (members) | Ask Vabrato `/my/assistant`, My to-dos `/my/todos`, My drafts `/my/drafts`, My flyers `/my/flyers`, each under today's flag conditions |
| Listings (staff) | Our listings `/listings`, Open houses `/open-houses`, MLS sync `/mls` |
| Deals (staff) | Deals `/deals`, Vendors `/vendors` |
| Reports (staff) | Seller reports `/reports`, Market stats `/stats`, CMAs `/cmas`, Presentations `/presentations` |
| Website (staff) | Content `/content`, Featured listings `/featured` |

`DealShell` turns the section row off: a deal page already has its own tabs.

**More** (`/my/more`, `/more`) lists every destination that is not a primary
item for that person, in groups, each row with an icon and a one-line
description, then Sign out (the existing `signOutAction` forms), the agent or
team card, and for members the legal footer the shell already renders.

- buyer: Tours, Documents, Sold near me (when `vow`); the assistant pages
  that are on; Account and alerts.
- seller: Home value `/sell`, Pre-sale projects `/transform`, Search homes
  `/search`; the assistant pages that are on; Account and alerts.
- both: Search homes, Saved homes, Tours, Sold near me (when `vow`); Listing
  activity, Home value, Pre-sale projects; the assistant pages that are on;
  Account and alerts.
- staff: Members; the Listings, Reports and Website pages; Assistant; My
  profile, Settings.

**Top bar, every screen:** logo (links to the person's home), then an Ask
Vabrato link when the assistant is on (visible label
"Ask" below `sm` and "Ask Vabrato" from `sm`, accessible name "Ask Vabrato";
"Assistant" in the console, always shown),
the bell (buyers only, unchanged; `NotificationBell` in the console), and the
avatar as a link to `/my/account` (console: `/profile`).

**A page's own `topRight`** (a status pill, a button) sits beside the page
title, at the right on a wide screen and under the title on a narrow one
(`AppShell` prop `pageActions`). It was first drawn in the top bar; the build
check at 320 px showed that logo, pill, Ask Vabrato, bell and avatar do not
fit in one bar (the page scrolled sideways), so it moved. No page repeats a
menu item there: the buyer home's "Search homes" button was removed for that
reason.

Ask Vabrato is deliberately not merged into Messages: Messages is a person,
and AI must never read as the agent.

**Public pages.** For a signed-in member below `md`, `/search` and
`/listing/*` show the same five-item bar, so Search does not feel like leaving
the portal. It is a client island in `SiteChrome`; the role and unread count
come from a new private, uncached `GET /api/my/nav`. Signed-out visitors make
no request, and public pages stay static.

The current primary item for each page key is a total mapping
(`memberTab`, `consoleTab`): pages that are not primary items highlight More,
except `/my/alerts`, which highlights nothing because the bell carries
`aria-current`.

### Frame (`packages/ui`)

New `AppShell` with two desktop variants, plus `TabBar`, `TopNav`, `SideNav`,
`SectionTabs`, `MoreList`, `BrandFan`, and `Avatar` moved to its own file.
`PortalShell` is deleted once the style guide example moves to `AppShell`.

- Below `md`: sticky white top bar (56 px), page header (eyebrow and `h1`),
  section row, `main`, then a fixed bottom `nav` with five links (icon over
  label, 64 px plus `env(safe-area-inset-bottom)`).
- `md`+, variant `top` (members): the five primary links sit in the top bar;
  content is centred at `max-w-site`.
- `md`+, variant `side` (console): navy sidebar with the logo, eight rows
  with icons, and the signed-in box (name and role, My profile, Settings,
  Sign out).
- Links render through a `LinkComponent` prop so the apps pass `next/link`
  and `packages/ui` stays free of Next.js.
- Root layouts export `viewport` with `viewportFit: "cover"` so the safe-area
  inset is honoured.

Accessibility requirements for the frame:

- The bars are `nav` landmarks with links, not ARIA tabs; the current link
  has `aria-current="page"`. The skip link stays first.
- Every link target is at least 44 by 44 CSS px.
- Count badges carry text: "2 unread", "3 new".
- Content gets bottom padding equal to the bar, and the document gets
  `scroll-padding-top` and `scroll-padding-bottom`, so focus is never covered.
- Inactive labels use `text-muted` on white (5.07:1). No information by
  colour alone: the current item also has the gold bar and bold text.
- Works at 320 px wide and at 200% text size (labels may wrap; the bar grows).

### Brand

- `logoSrc="/brand/vabrato-logo.png"` in both shells. The console gets a copy
  of the file under `apps/va/public/brand/`.
- `BrandFan`: the logo's fan redrawn as SVG arcs, decorative, used at low
  opacity on navy headers and as the no-photo panel.
- No new colour tokens. Gold marks the single thing to notice (current item,
  a count, the next step). Green and red stay status-only.
- `font-display` for big numerals and page titles, `font-subhead` for section
  titles, `font-body` elsewhere.

### Screens (stages 2 to 4)

**Seller home** (`/my/seller`): hero (listing photo or `BrandFan` panel,
status `Pill`, address, the `closingHeadline` number set large, COE date,
steps done out of total from `timelineItems`), `WiringBanner` unchanged
directly under it, a "Next up" card (the timeline item in state `next`), the
sale's to-dos as read-only state rows (not checkboxes), the four KPI tiles
when the listing is linked, a strip of up to four listing photos with a link
to the public listing page (linked listing only), the full `Timeline` with
"Add to calendar", and the agent card (photo, name, title, Message, phone). "Weekly listing
activity" moves to the Activity page. Existing states stay: no sale yet,
several sales, `is_test`.

- Photo source (revised for the stage 2 plan, 2026-12-16): one read,
  `getListing` (the public listing page's IDX reader), for both the hero
  and the strip. `listing_cards` was the first choice; it returns only
  Active, ActiveUnderContract and Pending listings, and the strip links to
  the page `getListing` serves. Hero = first photo that `resolveListingPhoto`
  accepts; strip = the next four; the link is `listingPath`. Photos show
  only when `is_own_listing` (MLS-2): another broker's listing gets the
  panel and no strip. The read is best effort: if it fails, the page
  renders with the panel. `MlsAttribution` shows whenever a feed photo or
  performance data shows.
- Agent card (revised for the stage 2 plan, 2026-12-16): the card at the
  foot of every portal page (`MemberShell`) gains the agent's photo and a
  Message button, instead of a second card on the seller home. The photo is
  the one uploaded in the console (`agent_profiles.photo_path`); otherwise
  initials. The `www.vabrato.com` headshots are not used: they do not load
  on the draft address.

**Buyer home** (`/my/buyer`): greeting; four linked numbers (saved homes,
new updates, open tour requests, homes pursued); "Homes I'm pursuing" as
cards (photo, address, price, beds and baths, `StatusLadder` restyled as a
five-step bar that keeps its `ol` semantics); `TrackForm` behind a
disclosure; "What changed" (three items); the agent card. A member with no
saved homes, searches or tracked homes sees three first steps instead.
"Saved homes" and "Saved searches" panels leave the home page.

- Card data: `cards(db, keys)` for tracked homes that have a `listing_key`.
  Badges come only from data that exists: `next_open_house_start/end` and a
  price change found in `alertFeed`. `!is_own_listing` shows `IdxIcon` and
  "Listing courtesy of <list_office_name>".
- Revised for the stage 3 plan (2026-12-16):
  - The greeting is by time of day in Pacific time ("Good evening, Jordan").
  - Tours counts requests that are requested or confirmed; Pursuing counts
    tracked homes that are not lost or purchased and links to the list on
    the same page.
  - At most two badges per card: the newest price alert for that home among
    the latest 20 alerts, worded as the change list words it ("Price
    reduced"), and the next open house. No "down by" amount: the old price
    is not stored (review item 3).
  - The address is the card's link, stretched over the card; the thumbnail
    is decorative.
  - First steps show when there are no saved homes, saved searches, tracked
    homes or tour requests; the band then shows the greeting alone.

**Console Today** (`/`): four linked numbers (new leads, unread messages,
active deals, open houses this week); "Needs you today" (due to-dos, new
leads, unread member threads, most urgent first); "Closing soon" (active
deals within 14 days of COE); "This weekend" (open houses); then the existing
missing-documents panel as a count per sale, MLS feed, automations, and the
30-day figures that are KPI tiles today.

Console Today rulings (revised for the stage 4 plan, 2026-12-16):

- "Today" is California's date across the console: `todayISO()` reads
  America/Los_Angeles, not the server clock (UTC on Vercel), so days to
  close, overdue and Closing soon agree after 4 PM Pacific.
- Needs you today, in order: to-dos past due (oldest first), new leads
  (waiting longest first), member threads waiting on a reply (waiting
  longest first), to-dos due today. At most 8 rows, then "N more" with
  links to Leads and Messages. The rest of the 7-day to-do list stays as
  "Later this week", with its Done and Delete buttons.
- Closing soon also lists active deals past their close of escrow, first
  and in red.
- One window for open houses: our listings' open houses in the next 7
  days, for both the number and the list ("Open houses this week").
- Closing soon and open houses are text rows; no listing photos in the
  console.
- The "Newest leads" table leaves Today; new leads are in Needs you today,
  and the routing line moves to Automations.
- Missing documents shows counts per sale; the names stay on the sale's
  Documents tab.

**Console lists below `md`:** leads render as cards, not a table; deal tabs
scroll horizontally in one row; "Done" and "Delete" become buttons with
44 px targets and Delete confirms.

- (revised for the stage 4 plan, 2026-12-16) One view helper feeds both
  the table (from `md`) and the cards (below it). Done and Delete are small
  outlined buttons, 44 px tall, with space between.

### Stage 5

Per-page titles (`title.template` in the two layouts, `metadata` or
`generateMetadata` per page); member messages as a chat (newest last,
composer pinned above the tab bar, refresh on an interval and on focus);
`overflow-x-auto` around the price-history table in `/my/listing/[key]`;
shorter page headers below `md`; MLS-safe mockups and `docs/STATUS.md`.

Stage 5 rulings (revised for the stage 5 plan, 2026-12-16):

- Page titles are fixed words per page (`metadata`, not `generateMetadata`),
  never a person's name or an address: "Lead", "Deal", "Listing". Patterns:
  "Saved homes | My portal | Vabrato" and "Leads | Vabrato Console". `/my`
  (it only redirects) and `/demo` keep the layout's default title.
- Messages shows the newest 200 messages (it showed the oldest 200), oldest
  first, in a scrolling log that opens at the newest; the wiring banner stays
  above it. The box to write in stays on screen just above the tab bar on a
  phone and at the bottom of the window on a computer. The page refreshes
  every 30 seconds while in view and when the member returns (never twice
  within 2 seconds), keeps what is being typed, and marks messages read only
  when one from the team is unread.
- Page title 24 px below `md`, 28 px from it; title block padding 12 px
  below `md`.
- Set-aside items from stages 1 to 4 join this stage: the avatar's spoken
  name starts with its initials (WCAG 2.5.3); `initials()` lives once, in
  `packages/ui`; the portal footer's Privacy and Terms links are 24 px tall;
  no Message button on the Messages page; "What changed" shows the IDX mark
  for another broker's listing and 24 px title links; the portal's loading
  placeholder moves to each framed section (none on `/my` or
  `/my/welcome`); the tab bar on search and listing pages asks for the menu
  only on phones; the console gets the website's icon.
- Mockups: four MLS-safe pictures (menu, seller home, buyer home, console
  Today) cut from the redesign screenshots already in the repo.
- Two pull requests: page titles and Messages first; the set-aside fixes,
  icon and mockups second, on top of the first.

## Stages

| Stage | Scope | PRs |
|---|---|---|
| 1 | The menu: shared frame; member portal; console; tab bar on `/search` and `/listing/*` for signed-in members below `md` | 4 |
| 2 | Seller home | 1 |
| 3 | Buyer home | 1 |
| 4 | Console Today and lists | 1 |
| 5 | Smaller fixes; mockups and STATUS | 2 |

Stage 1 is planned in `docs/superpowers/plans/2026-12-16-portal-menu.md`,
stage 2 in `docs/superpowers/plans/2026-12-16-seller-home.md`, stage 3 in
`docs/superpowers/plans/2026-12-16-buyer-home.md`, stage 4 in
`docs/superpowers/plans/2026-12-16-console-today.md`, stage 5 in
`docs/superpowers/plans/2026-12-16-smaller-fixes.md`.

## Open questions for the owner (defaults in bold)

1. Ask Vabrato: **its own top-bar entry**, or inside Messages.
2. `both` primary items: **Buying, Selling, Documents, Messages, More**, or
   Saved in place of Documents.
3. `WiringBanner` wording: **unchanged**, or a shorter text that Mark
   approves.
4. Before the live MLS feed: **the `BrandFan` panel**, or the owner's own
   photos on the demo listings through `photo_storage_path` (stored in
   Supabase Storage, never in the repo).

## Corrections to the mockup canvas

The first canvas showed a few things this design does not build. They were
corrected on the canvas on 2026-12-16:

- seller to-dos were drawn as checkboxes; they are read-only state rows;
- the seller screens had a bell; only buyers have one;
- the KPI labels are the real ones (tour requests, open-house visitors);
- the buyer numbers are saved homes, new updates, tours, pursuing;
- no "Offer due" badge (no such field);
- the wiring text is the real `WiringBanner` text;
- the More screen carries the full broker disclosure line;
- the buyer screen shows the Ask Vabrato entry, and the IDX line on another
  broker's listing.

## Left to the builder

- Exact Tailwind classes and spacing, within the tokens.
- Icon drawings, in the style of `icons.tsx` (24 px grid, 1.6 stroke).
- The shape of `BrandFan`'s arcs.
- Skeleton shapes in `loading.tsx`.
- How "Needs you today" orders items of different kinds, as long as overdue
  to-dos come first.
