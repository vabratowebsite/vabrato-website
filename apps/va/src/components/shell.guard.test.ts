import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isBarePath } from "../lib/bare-paths";

const SRC = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(SRC, p), "utf8");

function* pages(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* pages(p);
    else if (name === "page.tsx") yield p;
  }
}

describe("console frame", () => {
  it("lists work on a phone: lead cards, one row of deal tabs, real Done and Delete buttons (redesign stage 4)", () => {
    const leads = read("app/leads/page.tsx");
    expect(leads).toMatch(/leadView\(/);
    expect(leads).toMatch(/className="[^"]*(?<![:\w-])hidden\b[^"]*\bmd:block\b/); // the table from tablet width up
    expect(leads).toMatch(/className="[^"]*\bmd:hidden\b/); // the cards below it
    const tabs = read("components/deal-shell.tsx");
    expect(tabs).toMatch(/aria-label="Deal sections" className="[^"]*\boverflow-x-auto\b/);
    expect(tabs).not.toMatch(/aria-label="Deal sections" className="[^"]*\bflex-wrap\b/);
    // A scrolling row clips a ring drawn outside the tab: the tabs draw theirs inside.
    expect(tabs.slice(tabs.indexOf('aria-label="Deal sections"'))).toMatch(/focusLightInset,/);
    const calls = read("components/calls.tsx");
    const todo = calls.slice(calls.indexOf("export function TodoList"));
    expect(todo).toMatch(/className=\{btnSmall\}[^>]*onClick=\{\(\) => run\(\(\) => setTodoDoneAction/);
    expect(todo).toMatch(/className=\{btnSmallDanger\}[^>]*onClick=\{\(\) => window\.confirm\(/);
  });
  it("Today leads with the band and what needs you (redesign stage 4)", () => {
    const page = read("app/(today)/page.tsx");
    expect(read("components/console-shell.tsx")).toMatch(/header=\{hero\}/);
    expect(page).toMatch(/hero=\{\s*<PortalBand\b/);
    const at = (s: string) => page.indexOf(s);
    for (const [a, b] of [
      ["needsYouToday(", "closingSoon("],
      ['title="Needs you today"', 'title="Closing soon"'],
      ['title="Closing soon"', 'title="Open houses this week"'],
      ['title="Open houses this week"', "Missing documents"],
    ] as const) {
      expect(at(a)).toBeGreaterThan(-1);
      expect(at(a)).toBeLessThan(at(b));
    }
    expect(page).not.toMatch(/Newest leads/);
    expect(page).toMatch(/Routing settings/); // the routing line moved, not lost
  });
  it("a deal page turns the section row off; the shell shows it by default", () => {
    expect(read("components/deal-shell.tsx")).toMatch(/sections=\{false\}/);
    expect(read("components/console-shell.tsx")).toMatch(/sections = true/);
  });
  it("keeps sign-out, the sync warning and the AI test-mode note", () => {
    const shell = read("components/console-shell.tsx");
    for (const needle of ["signOutAction", "The MLS sync is failing or late", "AI test mode", "Skip to content"]) expect(shell).toContain(needle);
  });
  it("the console has the website's icon (redesign stage 5)", () => {
    expect(read("app/icon.svg")).toBe(readFileSync(join(SRC, "../../web/src/app/icon.svg"), "utf8"));
  });
  it("has More, loading and error screens that read no data", () => {
    expect(read("app/more/page.tsx")).toMatch(/current="more"/);
    expect(read("components/console-loading.tsx")).not.toMatch(/supabase/);
    expect(read("app/error.tsx")).not.toMatch(/error\.(message|stack|digest)/);
  });
  it("puts a page's own topRight beside the title, and links through next/link", () => {
    // Same rule as the member shell: at 320 px the top bar only has room for the frame's own controls.
    const shell = read("components/console-shell.tsx");
    expect(shell).toMatch(/pageActions=\{topRight\}/);
    expect(shell).toMatch(/LinkComponent=\{Link\}/);
    expect(shell).not.toMatch(/consoleNav\(/);
  });
  it("uses the real logo, the same file as the website", () => {
    const here = join(SRC, "../public/brand/vabrato-logo.png");
    expect(existsSync(here)).toBe(true);
    expect(readFileSync(here).equals(readFileSync(join(SRC, "../../web/public/brand/vabrato-logo.png")))).toBe(true);
    expect(read("components/console-shell.tsx")).toContain('logoSrc="/brand/vabrato-logo.png"');
  });
  it("asks for the safe-area viewport so the bottom bar clears the home indicator", () => {
    expect(read("app/layout.tsx")).toMatch(/viewportFit: "cover"/);
  });
  it("every page that shows the staff frame turns non-staff away first", () => {
    // The frame lists the staff menu and runs staff queries, so a signed-in
    // client must get the "No access" screen, on More as on every other page.
    const open: string[] = [];
    let framed = 0;
    for (const file of pages(join(SRC, "app"))) {
      const src = readFileSync(file, "utf8");
      if (!/<(ConsoleShell|DealShell)\b/.test(src)) continue;
      framed += 1;
      if (!/if \(!isStaff\) return <AccessDenied profile=\{profile\} \/>;/.test(src)) open.push(relative(SRC, file));
    }
    expect(framed).toBeGreaterThan(30);
    expect(open).toEqual([]);
  });
  it("the loading screen draws the frame's outline only on pages that have the frame", () => {
    // Sign-in, the demo page and the print pages have no sidebar or tab bar:
    // a frame-shaped placeholder would flash the wrong layout there.
    const wrong: string[] = [];
    for (const file of pages(join(SRC, "app"))) {
      const route = "/" + relative(join(SRC, "app"), file).replace(/\\/g, "/").replace(/\/?page\.tsx$/, "").replace(/\[[^\]]+\]/g, "x");
      const framed = /<(ConsoleShell|DealShell)\b/.test(readFileSync(file, "utf8"));
      if (isBarePath(route) === framed) wrong.push(`${route} (${framed ? "has the frame" : "no frame"})`);
    }
    expect(wrong).toEqual([]);
    expect(read("components/console-loading.tsx")).toMatch(/isBarePath/);
  });
  it("gives every framed section a loading screen, and none above sign-in or the demo page", () => {
    // A loading screen makes a page answer 200 before it has decided anything.
    // While the demo link is off, /demo must answer "not found" exactly like an
    // address that does not exist, so no loading.tsx may sit above it.
    const app = join(SRC, "app");
    expect(existsSync(join(app, "loading.tsx"))).toBe(false);
    for (const bare of ["login", "demo"]) expect(existsSync(join(app, bare, "loading.tsx"))).toBe(false);
    const missing: string[] = [];
    for (const name of readdirSync(app)) {
      const dir = join(app, name);
      if (!statSync(dir).isDirectory()) continue;
      const framed = [...pages(dir)].some((f) => /<(ConsoleShell|DealShell)\b/.test(readFileSync(f, "utf8")));
      if (!framed) continue;
      const file = join(dir, "loading.tsx");
      if (!existsSync(file) || !/ConsoleLoading as default/.test(readFileSync(file, "utf8"))) missing.push(name);
    }
    expect(missing).toEqual([]);
  });
  it("PortalShell is gone", () => {
    expect(existsSync(join(SRC, "../../../packages/ui/src/web/portal/PortalShell.tsx"))).toBe(false);
  });
});
