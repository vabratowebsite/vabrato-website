import type { MetadataRoute } from "next";
import { listingPath } from "@/lib/format";
import { GUIDES } from "@/lib/live/guides";
import { LEGACY_POST_SLUGS } from "@/lib/live/posts";
import { listCities, searchListings } from "@/lib/public/listings";
import { DEFAULT_FILTERS } from "@/lib/search-params";
import { absoluteUrl } from "@/lib/seo";

// Generated now, served once indexing opens in S9 (robots still disallows all).
// Hidden-address listings use the city-only slug (review item 7).
export const revalidate = 900;

// Pages carried over from www.vabrato.com keep their old paths (/buyers, /home-valuation, ...).
const LIVE_PATHS = ["/home-valuation", "/what-is-my-home-worth", "/find-my-dream-home", "/help-me-relocate", "/explore", "/latest-video", "/vlogs", "/call-us", "/sitemap"];
const GUIDE_PATHS = Object.entries(GUIDES).flatMap(([key, g]) => [`/${key}`, ...g.steps.map((s) => `/${key}/${s.slug}`)]);
const STATIC_PATHS = [
  ...["/", "/search", "/properties", "/open-houses", "/neighborhoods", "/sell", "/buy", "/about", "/testimonials", "/transform", "/insights", "/contact", "/privacy", "/terms", "/accessibility"],
  ...LIVE_PATHS,
  ...GUIDE_PATHS,
  ...LEGACY_POST_SLUGS.map((s) => `/insights/${s}`),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((p) => ({ url: absoluteUrl(p) }));
  try {
    for (const c of await listCities()) entries.push({ url: absoluteUrl(`/neighborhoods/${c.slug}`) });
    for (let page = 1; page <= 200; page++) {
      const { rows, total } = await searchListings({ ...DEFAULT_FILTERS, page }, { pageSize: 100 });
      for (const r of rows) entries.push({ url: absoluteUrl(listingPath(r)), lastModified: r.modification_ts });
      if (page * 100 >= total) break;
    }
  } catch {
    // Database not reachable at build time: static entries only.
  }
  return entries;
}
