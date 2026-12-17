import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Structural guards for the public site.
// - Data levels (MLS-4/6/7): the public route groups and lib/public never
//   touch VOW or FULL data. Scoped to (site) and (sancarloslife) so /my (S5)
//   can use VOW data without tripping this (review item 16).
// - MLS-1: any route file that reads listing data renders <MlsAttribution>.
// - Footer: broker disclosure and Equal Housing Opportunity on every page.

const SRC = fileURLToPath(new URL("..", import.meta.url));
const PUBLIC_DIRS = ["app/(site)", "app/(sancarloslife)", "lib/public", "components"].map((d) => join(SRC, d));

function* files(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) yield p;
  }
}

const FORBIDDEN = [
  /\bmls_listing_vow\b/,
  /\bmls_price_events\b/,
  /\bmls_listing_full\b/,
  /\bmls_members\b/,
  /\bmls_agent_access\b/,
  /@vabrato\/mls\/full/,
  /\bprojectVow\b/,
  /\bprojectFull\b/,
  /projectForLevel\([^)]*["']VOW["']/,
  /has_vow_access|has_full_mls_access/,
];

describe("public site guards", () => {
  it("never reads VOW or FULL data in the public route groups (MLS-4/6/7)", () => {
    const hits: string[] = [];
    for (const dir of PUBLIC_DIRS) {
      for (const f of files(dir)) {
        const text = readFileSync(f, "utf8");
        for (const re of FORBIDDEN) if (re.test(text)) hits.push(`${relative(SRC, f)}: ${re}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("renders MLS attribution on every route that reads listing data (MLS-1)", () => {
    const missing: string[] = [];
    for (const dir of PUBLIC_DIRS.slice(0, 2)) {
      for (const f of files(dir)) {
        if (!/(page|layout)\.tsx$/.test(f)) continue;
        const text = readFileSync(f, "utf8");
        const readsListings = /\b(searchListings|getListing|ownSoldListings|loadListing|openHouseSigninInfo)\b/.test(text);
        // <ListingDetail> renders the attribution itself (checked below).
        // Redirect-only routes render nothing, so they show no MLS data.
        const renders = /<[A-Za-z]/.test(text);
        if (readsListings && renders && !/<(MlsAttribution|ListingDetail)\b/.test(text)) missing.push(relative(SRC, f));
      }
    }
    expect(missing).toEqual([]);
    expect(readFileSync(join(SRC, "components/listings/ListingDetail.tsx"), "utf8")).toMatch(/<MlsAttribution\b/);
  });

  it("serves homes.sancarloslife.com only while site_scl_enabled is on, with the broker disclosure (review item 1)", () => {
    const layout = readFileSync(join(SRC, "app/(sancarloslife)/scl/layout.tsx"), "utf8");
    expect(layout).toMatch(/flagEnabled\("site_scl_enabled"\)\)\) notFound\(\)/);
    expect(layout).toMatch(/BROKER_DISCLOSURE/);
    expect(layout).toMatch(/<EqualHousingIcon/);
    const listing = readFileSync(join(SRC, "app/(sancarloslife)/scl/listing/[key]/[slug]/page.tsx"), "utf8");
    expect(listing).toMatch(/canonical: `\$\{SITE_URL\}\$\{listingPath\(parts\)\}`/);
  });

  it("collects personal data only through LeadForm, which shows the privacy notice and consent line (review item 4)", () => {
    const leadForm = readFileSync(join(SRC, "components/forms/LeadForm.tsx"), "utf8");
    expect(leadForm).toMatch(/\/privacy/);
    expect(leadForm).toMatch(/may call or text me/);
    expect(leadForm).toMatch(/name="website"/); // honeypot
    const stray: string[] = [];
    for (const dir of PUBLIC_DIRS) {
      for (const f of files(dir)) {
        if (f.endsWith("LeadForm.tsx")) continue;
        const text = readFileSync(f, "utf8");
        // Search forms are GET forms with no personal data; anything else must use LeadForm.
        for (const m of text.matchAll(/<form\b[^>]*>/g)) if (!/method="get"/.test(m[0])) stray.push(`${relative(SRC, f)}: ${m[0]}`);
        if (/type="email"/.test(text) && !/<LeadForm\b/.test(text) && !f.endsWith("fields.tsx")) stray.push(`${relative(SRC, f)}: email field outside LeadForm`);
      }
    }
    expect(stray).toEqual([]);
  });

  it("puts the broker disclosure and Equal Housing logo in the vabrato.com footer", () => {
    // The (site) layout and the root not-found page both render <SiteChrome>.
    for (const file of ["app/(site)/layout.tsx", "app/not-found.tsx"]) {
      expect(readFileSync(join(SRC, file), "utf8")).toMatch(/<SiteChrome>/);
    }
    // The www.vabrato.com-style footer (components/live/LiveFooter.tsx).
    const chrome = readFileSync(join(SRC, "components/SiteChrome.tsx"), "utf8");
    expect(chrome).toMatch(/<LiveFooter \/>/);
    const footer = readFileSync(join(SRC, "components/live/LiveFooter.tsx"), "utf8");
    expect(footer).toMatch(/<EqualHousingIcon/);
    expect(footer).toMatch(/\{BROKER_DISCLOSURE\}/);
  });
});

// S5: member portal and account pages.
describe("member and account guards", () => {
  const read = (p: string) => readFileSync(join(SRC, p), "utf8");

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

  it("keeps /my out of search engines and caches", () => {
    const layout = read("app/my/layout.tsx");
    expect(layout).toMatch(/export const dynamic = "force-dynamic"/);
    expect(layout).toMatch(/robots: \{ index: false, follow: false \}/);
    expect(read("app/(account)/layout.tsx")).toMatch(/robots: \{ index: false, follow: false \}/);
  });

  // Pre-launch: the site is public on vercel.app for review but must not be
  // indexed. Three layers until S9 removes them together.
  it("keeps the whole site out of search engines until launch", async () => {
    expect(read("app/layout.tsx")).toMatch(/robots: \{ index: false, follow: false \}/);
    expect(read("app/robots.ts")).toMatch(/disallow: "\/"/);
    expect(read("app/robots.ts")).not.toMatch(/\ballow:/);
    for (const f of files(join(SRC, "app"))) expect(readFileSync(f, "utf8"), relative(SRC, f)).not.toMatch(/index: true/);
    const { default: config } = await import("../../next.config");
    const rules = (await config.headers?.()) ?? [];
    const all = rules.find((r) => r.source === "/:path*");
    expect(all?.headers).toContainEqual({ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" });
  });

  // Demo sign-in (0052) is temporary: one tap signs in as a demo account.
  // Launch (S9) lifts the three noindex layers above. While either demo
  // sign-in route is still in the repo, all three must still be in place, so
  // lifting them with demo sign-in left behind fails here. Delete both
  // routes, the console's Settings panel and helpers, and add a migration
  // that drops what 0052 created; then this test goes too.
  it("demo sign-in is gone before the site can be indexed", async () => {
    const repo = join(SRC, "..", "..", "..");
    const left = ["apps/web/src/app/auth/demo", "apps/va/src/app/demo"].filter((p) => existsSync(join(repo, p)));
    const { default: config } = await import("../../next.config");
    const header = ((await config.headers?.()) ?? []).find((r) => r.source === "/:path*")?.headers ?? [];
    const notIndexed =
      /robots: \{ index: false, follow: false \}/.test(read("app/layout.tsx")) &&
      /disallow: "\/"/.test(read("app/robots.ts")) &&
      header.some((h) => h.key === "X-Robots-Tag" && /noindex/.test(h.value));
    expect(notIndexed ? [] : left, "demo sign-in must be removed before the site can be indexed").toEqual([]);
  });

  it("never reads FULL data anywhere in the web app (MLS-7)", () => {
    const FULL = [/\bmls_listing_full\b/, /\bmls_members\b/, /\bmls_agent_access\b/, /@vabrato\/mls\/full/, /\bprojectFull\b/, /has_full_mls_access/];
    const hits: string[] = [];
    for (const dir of ["app", "member", "lib", "components"]) {
      for (const f of files(join(SRC, dir))) {
        const text = readFileSync(f, "utf8");
        for (const re of FULL) if (re.test(text)) hits.push(`${relative(SRC, f)}: ${re}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("links the privacy notice wherever account details are collected", () => {
    for (const f of ["member/components/AuthForms.tsx", "app/(account)/sign-in/page.tsx", "app/my/welcome/page.tsx"]) {
      expect(read(f), f).toMatch(/href="\/privacy"/);
    }
  });

  it("puts the broker disclosure and Equal Housing logo on every portal page", () => {
    const shell = read("member/components/MemberShell.tsx");
    expect(shell).toMatch(/BROKER_DISCLOSURE/);
    expect(shell).toMatch(/<EqualHousingIcon/);
    for (const f of files(join(SRC, "app/my"))) {
      if (!f.endsWith("page.tsx")) continue;
      const text = readFileSync(f, "utf8");
      // Pages either render inside MemberShell or are full-page notices/redirects without listing data.
      expect(/<MemberShell/.test(text) || /^\s*<main id="main"/m.test(text) || /redirect\(/.test(text), relative(SRC, f)).toBe(true);
    }
  });

  it("never offers the VOW checkbox unless the flag is on", () => {
    expect(read("app/my/account/page.tsx")).toMatch(/\{vowEnabled && \([\s\S]*?<VowForm/);
    for (const f of ["member/components/AuthForms.tsx", "member/components/AccountForms.tsx"]) {
      const text = read(f);
      for (const m of text.matchAll(/name="vow"/g)) {
        const before = text.slice(Math.max(0, m.index! - 400), m.index);
        expect(/vowEnabled &&|VowForm\(/.test(before), `${f}: vow checkbox not gated`).toBe(true);
      }
    }
  });
});

// S5 PR 2: saved homes, saved searches, VOW member pages.
describe("member listing guards", () => {
  const read = (p: string) => readFileSync(join(SRC, p), "utf8");

  it("renders MLS attribution on every /my page that shows listing data (MLS-1, review item 4)", () => {
    const missing: string[] = [];
    for (const f of files(join(SRC, "app/my"))) {
      if (!f.endsWith("page.tsx")) continue;
      const text = readFileSync(f, "utf8");
      const readsListings = /\b(savedListings|soldSearch|memberListing|cards\(|search_listings|listing_cards|alertFeed|listingPerformance)\b/.test(text);
      if (readsListings && !/<MlsAttribution\b/.test(text)) missing.push(relative(SRC, f));
    }
    expect(missing).toEqual([]);
  });

  it("serves the VOW pages only while vow_enabled is on (review item 1)", () => {
    for (const f of ["app/my/sold/page.tsx", "app/my/listing/[key]/page.tsx"]) {
      expect(read(f), f).toMatch(/if \(!\(await flagEnabled\("vow_enabled"\)\)\) notFound\(\);/);
    }
    expect(read("app/api/my/listings/[key]/history/route.ts")).toMatch(/!\(await flagEnabled\("vow_enabled"\)\)\) return json\(\{ error: "unavailable" \}, 404\)/);
  });

  it("keeps VOW/FULL reads out of the islands that public pages import (MLS-6)", () => {
    const hits: string[] = [];
    for (const f of files(join(SRC, "member/components"))) {
      const text = readFileSync(f, "utf8");
      for (const re of FORBIDDEN) if (re.test(text)) hits.push(`${relative(SRC, f)}: ${re}`);
      if (/listing_price_history|listing_sold_detail|search_sold_listings/.test(text)) hits.push(`${relative(SRC, f)}: VOW RPC`);
    }
    expect(hits).toEqual([]);
  });

  it("puts no real history in the signed-out teaser (review item 2)", () => {
    const text = read("member/components/PriceHistory.tsx");
    expect(text).toMatch(/const DUMMY = \[/);
    expect(text).toMatch(/aria-hidden="true"/);
  });

  it("sends private, no-store responses and checks Origin on every member API write (review item 7)", () => {
    for (const f of files(join(SRC, "app/api/my"))) {
      const text = readFileSync(f, "utf8");
      expect(text, relative(SRC, f)).toMatch(/from "@\/member\/api"/);
      expect(text, relative(SRC, f)).not.toMatch(/NextResponse\.json/);
      for (const m of text.matchAll(/export async function (POST|PUT|PATCH|DELETE)\b[\s\S]*?\n\}/g)) {
        expect(m[0], `${relative(SRC, f)} ${m[1]}`).toMatch(/if \(!sameOrigin\(req\)\) return forbiddenOrigin\(\);/);
      }
    }
  });
});

// S5 PR 3: alerts.
describe("alert guards", () => {
  const read = (p: string) => readFileSync(join(SRC, p), "utf8");

  it("never unsubscribes on GET (review item 15)", () => {
    const route = read("app/api/alerts/unsubscribe/route.ts");
    const get = route.slice(route.indexOf("export async function GET"));
    expect(get).not.toMatch(/unsubscribeAlerts/);
    expect(read("app/(account)/alerts/unsubscribe/page.tsx")).not.toMatch(/unsubscribeAlerts\(/);
  });

  it("shows only the new price in the feed (review item 3)", () => {
    const feed = read("member/alerts.ts");
    expect(feed).toMatch(/select\("id, kind, listing_key, new_price, created_at, seen_at, saved_searches\(name\)"\)/);
    expect(feed).not.toMatch(/old_price|previous|close_price/);
  });
});

// S5 PR 4: documents, messages, tours.
describe("member records guards", () => {
  const read = (p: string) => readFileSync(join(SRC, p), "utf8");

  it("shows the wiring banner on documents and messages (CLAUDE.md, review item 8)", () => {
    for (const f of ["app/my/documents/page.tsx", "app/my/messages/page.tsx"]) expect(read(f), f).toMatch(/<WiringBanner\b/);
  });

  it("downloads only through short-lived signed URLs that force a download (review item 8)", () => {
    for (const f of ["app/api/my/documents/[id]/route.ts", "app/api/my/deal-docs/route.ts"]) {
      const text = read(f);
      expect(text, f).toMatch(/createSignedUrl\([^,]+, 60, \{ download: /);
    }
  });

  it("checks every upload's bytes before listing it (review item 8)", () => {
    const text = read("app/api/my/documents/complete/route.ts");
    expect(text).toMatch(/sniffDocumentType\(bytes\)/);
    expect(text).toMatch(/bucket\.remove\(\[path\]\)/);
  });

  it("renders messages as plain text (review item 9)", () => {
    // The member's conversation is drawn by ChatThread since redesign stage 5; the page must not draw any either.
    expect(read("app/my/messages/page.tsx")).not.toMatch(/dangerouslySetInnerHTML|<Markdown\b/);
    for (const f of ["member/components/ChatThread.tsx", "../../va/src/app/messages/[memberId]/page.tsx"]) {
      const text = read(f);
      expect(text, f).not.toMatch(/dangerouslySetInnerHTML|<Markdown\b/);
      expect(text, f).toMatch(/whitespace-pre-wrap/);
    }
  });

  it("never confirms a tour from the website (review item 16)", () => {
    // Only these may read a tour's status (the Tours page; the buyer home's count of open tours), and none may write it.
    const READERS = /my\/tours\/page\.tsx$|my\/buyer\/page\.tsx$|member\/buyer\.ts$|__tests__/;
    for (const f of files(SRC)) {
      const text = readFileSync(f, "utf8");
      if (!/tour_status/.test(text)) continue;
      expect(READERS.test(f), `${relative(SRC, f)} reads a tour's status`).toBe(true);
      if (/__tests__/.test(f)) continue;
      expect(/set_tour_status|\.(update|upsert|insert)\(/.test(text), `${relative(SRC, f)} could write a tour's status`).toBe(false);
    }
  });
});

describe("form submit guards", () => {
  it("never relies on a submit button's name/value (not reliably sent with server actions)", () => {
    const hits: string[] = [];
    for (const dir of [SRC, join(SRC, "../../va/src")]) {
      for (const f of files(dir)) {
        const text = readFileSync(f, "utf8");
        for (const m of text.matchAll(/<(button|SubmitButton)\b[^>]*>/gs)) if (/\bname=/.test(m[0]) && /\bvalue=/.test(m[0])) hits.push(`${relative(SRC, f)}: ${m[0].slice(0, 80)}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('exports only async functions from "use server" files (Next refuses to build otherwise)', () => {
    const bad: string[] = [];
    for (const dir of [SRC, join(SRC, "../../va/src")]) {
      for (const f of files(dir)) {
        const text = readFileSync(f, "utf8");
        if (!/^\s*["']use server["']/.test(text)) continue;
        for (const m of text.matchAll(/^export\s+(?!async\s+function|interface\b|type\b)(\w+\s+\w+)/gm)) bad.push(`${relative(SRC, f)}: export ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe("portal frame guards (redesign stage 1)", () => {
  it("the More page keeps Sign out and is not a place for new data", () => {
    const src = readFileSync(join(SRC, "app/my/more/page.tsx"), "utf8");
    expect(src).toMatch(/signOutAction/);
    expect(src).toMatch(/current="more"/);
    expect(src).not.toMatch(/\.from\(/);
  });

  it("the portal has a loading screen and an error screen that leak nothing", () => {
    const loading = readFileSync(join(SRC, "member/components/PortalLoading.tsx"), "utf8");
    const error = readFileSync(join(SRC, "app/my/error.tsx"), "utf8");
    expect(loading).toMatch(/aria-busy/);
    expect(loading).not.toMatch(/supabase|requirePortalMember/);
    expect(error).toMatch(/^"use client"/);
    expect(error).not.toMatch(/error\.(message|stack|digest)/);
  });

  it("the member shell puts a page's own topRight beside the title, not in the top bar", () => {
    // Found at 320 px: logo, status pill, AI Assistant, bell and avatar do not fit in one bar.
    const shell = readFileSync(join(SRC, "member/components/MemberShell.tsx"), "utf8");
    expect(shell).toMatch(/pageActions=\{topRight\}/);
    const topBar = shell.slice(shell.indexOf("topRight={"), shell.indexOf("</AppShell>"));
    expect(topBar).not.toMatch(/\{topRight\}/);
  });

  it("the member tab bar on public pages asks nothing for signed-out visitors and stays last on the page", () => {
    // Public pages are static and cached: a signed-out visitor must cause no
    // /api/my request, and the bar must come after the footer in reading order.
    const bar = readFileSync(join(SRC, "member/components/MemberTabBar.tsx"), "utf8");
    expect(bar).toMatch(/^"use client"/);
    expect(bar).toMatch(/enabled: signedIn === true && onPage/);
    expect([...new Set(bar.match(/\/api\/my\/[a-z-]+/g))]).toEqual(["/api/my/nav"]);
    const chrome = readFileSync(join(SRC, "components/SiteChrome.tsx"), "utf8");
    expect(chrome.indexOf("<MemberTabBar />")).toBeGreaterThan(chrome.indexOf("<LiveFooter />"));
    expect(chrome.indexOf("<LiveFooter />")).toBeGreaterThan(-1);
  });

  it("AI Assistant keeps its short label wherever the top bar is tight: phones, and tablets up to lg", () => {
    // Measured at 768 px with the menu across the top: the full label made the page scroll sideways.
    const shell = readFileSync(join(SRC, "member/components/MemberShell.tsx"), "utf8");
    expect(shell).toMatch(/<span className="sm:hidden md:inline lg:hidden">AI<\/span>/);
    expect(shell).toMatch(/<span className="hidden sm:inline md:hidden lg:inline">AI Assistant<\/span>/);
    expect(shell).toMatch(/aria-label="AI Assistant"/);
  });

  it("a printed flyer is the flyer alone: its print rules drop the frame's title block too", () => {
    // The frame hides its own bars in print. The page title used to sit inside
    // <header>, which the flyer's rules hide; it is now marked data-page-header.
    const flyer = readFileSync(join(SRC, "app/my/flyers/[id]/page.tsx"), "utf8");
    const rules = flyer.slice(flyer.indexOf("@media print"), flyer.indexOf("}`;"));
    expect(rules).toMatch(/\[data-page-header\][^{]*\{ display: none !important; \}/);
  });

  it("no portal page repeats a menu item as a button in the top bar", () => {
    // The top bar has little room on a phone (logo, AI Assistant, bell, avatar).
    // A page's own topRight is for that page's status or action, never a second
    // link to something already in the five-item menu.
    const MENU = ["/search", "/my/saved", "/my/messages", "/my/documents", "/my/more", "/my/seller", "/my/buyer"];
    const offenders: string[] = [];
    for (const file of files(join(SRC, "app/my"))) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/topRight=\{([^\n]*)/g)) {
        for (const href of MENU) if (m[1]!.includes(`href="${href}"`)) offenders.push(`${relative(SRC, file)}: ${href}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("redesign stage 5", () => {
  const read = (p: string) => readFileSync(join(SRC, p), "utf8");
  it("the price history scrolls in its own region on a phone", () => {
    const src = read("member/components/PriceHistory.tsx");
    expect(src.slice(src.indexOf("function History"))).toMatch(/<div className="mt-4 overflow-x-auto[^"]*" tabIndex=\{0\} role="region" aria-label="Price and sale history"/);
  });
  it("Messages works as a chat", () => {
    const page = read("app/my/messages/page.tsx");
    expect(page).toMatch(/loadChat\(supabase, profile\.id\)/); // the newest 200, marked read only when the team's are unread
    expect(page).toMatch(/<ChatThread\b/);
    expect(page.indexOf("<WiringBanner")).toBeLessThan(page.indexOf("<ChatThread")); // the banner stays above
    const thread = read("member/components/ChatThread.tsx");
    // New messages are fetched, not the whole page re-rendered: a page refresh could sit for 60 seconds before showing.
    expect(thread).toMatch(/refetchInterval: 30_000/);
    expect(thread).toMatch(/refetchOnWindowFocus: "always"/);
    expect(thread).toMatch(/"\/api\/my\/messages"/);
    expect(thread).toMatch(/<ChatLog\b/);
    expect(thread).not.toMatch(/router\.refresh/);
    expect(read("member/components/MessageForm.tsx")).toMatch(/invalidateQueries\(\{ queryKey: \["my", "messages"\] \}\)/); // a sent message shows at once
    // The box to write in sits above the tab bar on the first screen: the conversation is sized to fit
    // (a sticky box covered the newest messages, so there is none).
    expect(read("member/components/ChatLog.tsx")).toMatch(/fitLogHeight\(/);
    expect(page).not.toMatch(/\bsticky\b/);
    // A compact box (two lines, Send beside it), so it fits above the tab bar on a phone's first screen.
    const form = read("member/components/MessageForm.tsx");
    expect(form).toMatch(/rows=\{2\}/);
    expect(form).toMatch(/<div className="flex items-end gap-3">/);
  });
  it("the portal footer's Privacy and Terms links are at least 24 px tall; no Message button on Messages", () => {
    const shell = read("member/components/MemberShell.tsx");
    for (const href of ["/privacy", "/terms"]) expect(shell).toMatch(new RegExp(`href="${href}" className="[^"]*min-h-\\[24px\\]`));
    expect(shell).toMatch(/showMessage=\{current !== "messages"\}/);
  });
  it("the loading placeholder only where the frame is", () => {
    const my = join(SRC, "app/my");
    expect(existsSync(join(my, "loading.tsx"))).toBe(false); // /my only redirects
    expect(existsSync(join(my, "welcome/loading.tsx"))).toBe(false); // no frame there
    const framed = readdirSync(my).filter(
      (n) => statSync(join(my, n)).isDirectory() && [...files(join(my, n))].some((f) => f.endsWith("page.tsx") && /<MemberShell\b/.test(readFileSync(f, "utf8"))),
    );
    expect(framed.length).toBeGreaterThan(15);
    const missing = framed.filter((n) => !/PortalLoading as default/.test(existsSync(join(my, n, "loading.tsx")) ? readFileSync(join(my, n, "loading.tsx"), "utf8") : ""));
    expect(missing).toEqual([]);
  });
  it("the tab bar on search and listing pages asks for the menu only on a phone", () => {
    const bar = read("member/components/MemberTabBar.tsx");
    expect(bar).toMatch(/matchMedia\("\(max-width: 767px\)"\)/);
    expect(bar).toMatch(/addEventListener\("change"/); // follows a rotation
    expect(bar).toMatch(/enabled: signedIn === true && onPage && phone/);
  });
  it("initials live in one place", () => {
    for (const f of ["member/nav.ts", "../../va/src/lib/nav.ts"]) expect(read(f)).not.toMatch(/function initials/);
  });
});
