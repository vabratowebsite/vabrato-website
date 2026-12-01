import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Markdown } from "@vabrato/ui/markdown";
import { JsonLd } from "@/components/JsonLd";
import { PageBanner } from "@/components/live/PageBanner";
import { getLegacyPost } from "@/lib/live/posts";
import { getPost } from "@/lib/public/content";
import { articleJsonLd, breadcrumbJsonLd, pageMetadata } from "@/lib/seo";

// One post, in the live post design (www.vabrato.com/<slug>/): banner,
// title in large navy caps, the body in a narrower column. Console posts
// (Markdown) first; otherwise the archive copy from the old site.
export const revalidate = 900;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const db = await getPost(slug);
  if (db)
    return {
      slug: db.slug,
      title: db.title,
      excerpt: db.excerpt,
      publishedAt: db.published_at,
      body: { kind: "md" as const, text: db.body_md },
      cover: getLegacyPost(slug)?.cover ?? null,
    };
  const old = getLegacyPost(slug);
  if (old)
    return {
      slug: old.slug,
      title: old.title,
      excerpt: old.excerpt,
      publishedAt: old.publishedAt,
      body: { kind: "html" as const, text: old.html },
      cover: old.cover,
    };
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await load((await params).slug);
  if (!post) return { title: "Article not found | Vabrato" };
  return pageMetadata({
    title: `${post.title} | Vabrato`,
    description: post.excerpt,
    path: `/insights/${post.slug}`,
  });
}

export default async function PostPage({ params }: Props) {
  const post = await load((await params).slug);
  if (!post) notFound();
  const path = `/insights/${post.slug}`;
  return (
    <>
      <PageBanner
        title={post.title}
        image={post.cover ?? undefined}
        crumbs={[{ name: "Blog", href: "/insights" }, { name: post.title }]}
      >
        {post.publishedAt && (
          <p className="mt-3 font-body text-[12px] text-[#666]">
            {new Date(post.publishedAt).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
              timeZone: "America/Los_Angeles",
            })}
          </p>
        )}
      </PageBanner>
      <article className="mx-auto max-w-[780px] px-5 pb-20 pt-10">
        {post.body.kind === "md" ? (
          <Markdown>{post.body.text}</Markdown>
        ) : (
          <div className="live-prose" dangerouslySetInnerHTML={{ __html: post.body.text }} />
        )}
      </article>
      <JsonLd
        data={articleJsonLd({
          title: post.title,
          excerpt: post.excerpt,
          path,
          publishedAt: post.publishedAt,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Insights", path: "/insights" },
          { name: post.title, path },
        ])}
      />
    </>
  );
}
