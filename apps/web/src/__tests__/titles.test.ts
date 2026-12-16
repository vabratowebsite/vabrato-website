import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Redesign stage 5: every page names itself in the browser tab, in fixed
// words (never a person's name or an address: tab titles end up in browser
// history and synced devices).
const APP = fileURLToPath(new URL("../app/my", import.meta.url));
const UNTITLED = [""];
function* pages(dir: string): Generator<string> {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) yield* pages(p);
    else if (n === "page.tsx") yield p;
  }
}
const TITLE = /export const metadata(?::\s*Metadata)?\s*=\s*\{\s*title:\s*"([^"{}$`]+)"\s*\}/;

describe("page titles (redesign stage 5)", () => {
  it("the layout sets the pattern", () => {
    expect(readFileSync(join(APP, "layout.tsx"), "utf8")).toMatch(/template:\s*"%s \| My portal \| Vabrato"/);
  });
  it("every page names itself in fixed words; never a name, an address or a reading", () => {
    const wrong: string[] = [];
    for (const f of pages(APP)) {
      const route = relative(APP, f).replace(/\\/g, "/").replace(/\/?page\.tsx$/, "");
      const src = readFileSync(f, "utf8");
      if (UNTITLED.includes(route)) {
        if (/export const metadata|generateMetadata/.test(src)) wrong.push(`${route || "/"}: must keep the default`);
        continue;
      }
      if (/generateMetadata/.test(src) || !TITLE.test(src)) wrong.push(route);
    }
    expect(wrong).toEqual([]);
  });
});
