import type { PostSummary } from "@/lib/public/content";
import { LEGACY_POSTS, type LegacyPost } from "./legacy-posts";
import { fromLive, rewriteLiveHtml } from "./media";

// Insights = posts written in the console (database) + the archive of the
// 46 posts from www.vabrato.com. A database post with the same slug wins.

export interface PostListItem {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string | null;
  cover: string | null;
  legacy: boolean;
}

export function mergePosts(db: PostSummary[], limit?: number): PostListItem[] {
  const fromDb: PostListItem[] = db.map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    publishedAt: p.published_at,
    cover: legacyCover(p.slug),
    legacy: false,
  }));
  const taken = new Set(fromDb.map((p) => p.slug));
  const archive: PostListItem[] = LEGACY_POSTS.filter((p) => !taken.has(p.slug)).map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    publishedAt: p.publishedAt,
    cover: fromLive(p.cover),
    legacy: true,
  }));
  const all = [...fromDb, ...archive].sort(
    (a, b) => Date.parse(b.publishedAt ?? "1970-01-01") - Date.parse(a.publishedAt ?? "1970-01-01"),
  );
  return limit ? all.slice(0, limit) : all;
}

function legacyCover(slug: string): string | null {
  return fromLive(LEGACY_POSTS.find((p) => p.slug === slug)?.cover);
}

export function getLegacyPost(
  slug: string,
): (LegacyPost & { html: string; cover: string | null }) | null {
  const p = LEGACY_POSTS.find((x) => x.slug === slug);
  return p ? { ...p, cover: fromLive(p.cover), html: rewriteLiveHtml(p.html) } : null;
}

export const LEGACY_POST_SLUGS = LEGACY_POSTS.map((p) => p.slug);
