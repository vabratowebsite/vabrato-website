import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { GUIDES, type GuideKey } from "@/lib/live/guides";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { Button } from "@vabrato/ui/web";
import { LiveContainer, PageBanner } from "./PageBanner";
import { Roadmap } from "./Roadmap";

// Buyers / Sellers / Financing guide pages, as on www.vabrato.com: banner,
// title, step circles, then the step's copy.

const CTA: Record<GuideKey, { label: string; href: string }[]> = {
  buyers: [
    { label: "Search homes", href: "/search" },
    { label: "Find my dream home", href: "/find-my-dream-home" },
  ],
  sellers: [
    { label: "Home valuation", href: "/home-valuation" },
    { label: "Transform your home", href: "/transform" },
  ],
  financing: [
    { label: "Contact us", href: "/contact" },
    { label: "Search homes", href: "/search" },
  ],
};

export function guideStaticParams(key: GuideKey) {
  return GUIDES[key].steps.map((s) => ({ step: s.slug }));
}

export function guideMetadata(key: GuideKey, step?: string): Metadata {
  const g = GUIDES[key];
  if (!step) {
    return pageMetadata({
      title: `${g.title} | Vabrato Real Estate Services`,
      description: `${g.title}: ${g.steps.map((s) => s.title).join(", ")}. A step-by-step guide from Vabrato Real Estate Services.`,
      path: `/${key}`,
    });
  }
  const s = g.steps.find((x) => x.slug === step);
  if (!s) return { title: "Page not found | Vabrato" };
  return pageMetadata({
    title: `${s.title} | ${g.title} | Vabrato Real Estate Services`,
    description: s.description,
    path: `/${key}/${s.slug}`,
  });
}

export function GuidePage({ guide, step }: { guide: GuideKey; step?: string }) {
  const g = GUIDES[guide];
  const s = step ? g.steps.find((x) => x.slug === step) : undefined;
  if (step && !s) notFound();
  const base = `/${guide}`;
  const crumbs = s ? [{ name: g.title, href: base }, { name: s.title }] : [{ name: g.title }];
  return (
    <>
      <PageBanner title={s ? s.title : g.title} crumbs={crumbs} />
      <LiveContainer className="pt-0">
        <Roadmap label={`${g.title} steps`} base={base} steps={g.steps} current={s?.slug} />
        {s ? (
          <div className="live-prose" dangerouslySetInnerHTML={{ __html: s.html }} />
        ) : (
          g.intro && <div className="live-prose" dangerouslySetInnerHTML={{ __html: g.intro }} />
        )}
        <div className="mt-12 flex flex-wrap gap-5">
          {CTA[guide].map((c) => (
            <Button key={c.href} href={c.href}>
              {c.label}
            </Button>
          ))}
        </div>
      </LiveContainer>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: g.title, path: base },
          ...(s ? [{ name: s.title, path: `${base}/${s.slug}` }] : []),
        ])}
      />
    </>
  );
}
