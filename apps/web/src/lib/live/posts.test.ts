import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";
import { LEGACY_POST_SLUGS, getLegacyPost } from "./posts";

// The posts copied from www.vabrato.com link to each other and to pages by
// their old addresses. Each of those links must land on a page the new site
// serves, directly or through a redirect in next.config.ts.

type Rule = { source: string; destination: string };

/** Where the site sends `path`: follows the next.config redirects, matched the way Next matches them. */
async function land(path: string): Promise<string> {
  const rules = ((await nextConfig.redirects?.()) ?? []) as Rule[];
  let at = path;
  for (let hop = 0; hop < 5; hop++) {
    let next: string | null = null;
    for (const rule of rules) {
      const params = getPathMatch(rule.source, { removeUnnamedParams: true, strict: true })(at);
      if (!params) continue;
      next = rule.destination.split("#")[0]!.replace(/:(\w+)\*?/g, (_m, name: string) => [params[name]].flat().join("/"));
      break;
    }
    if (next === null) return at;
    at = next;
  }
  throw new Error(`redirect loop from ${path}`);
}

const SITE_PAGES = fileURLToPath(new URL("../../app/(site)", import.meta.url));

/** Addresses that have their own page file under app/(site), without a dynamic part. */
function staticRoutes(dir = SITE_PAGES, base = ""): string[] {
  const routes: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (!name.startsWith("[")) routes.push(...staticRoutes(p, `${base}/${name}`));
    } else if (name === "page.tsx") routes.push(base || "/");
  }
  return routes;
}

/** Site-relative page links in a post body, without the trailing slash. */
const pageLinks = (html: string) => [...html.matchAll(/href="(\/(?!\/)[^"#?]*)/g)].map((m) => m[1]!.replace(/\/+$/, "") || "/");

describe("posts copied from www.vabrato.com", () => {
  it("sends an old /blog/<post> address to the post", async () => {
    expect(await land("/blog/how-to-avoid-capital-gains-taxes-when-selling-your-home")).toBe("/insights/how-to-avoid-capital-gains-taxes-when-selling-your-home");
    expect(await land("/blog")).toBe("/insights");
  });

  it("has no link inside a post that ends on a missing page", async () => {
    const served = new Set([...staticRoutes(), ...LEGACY_POST_SLUGS.map((slug) => `/insights/${slug}`)]);
    const dead: string[] = [];
    let checked = 0;
    for (const slug of LEGACY_POST_SLUGS) {
      for (const link of pageLinks(getLegacyPost(slug)!.html)) {
        checked++;
        const at = await land(link);
        if (!served.has(at)) dead.push(`${slug}: ${link} -> ${at}`);
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(dead).toEqual([]);
  });
});
