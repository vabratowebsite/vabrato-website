import Link from "next/link";
import { LiveContainer, PageBanner } from "@/components/live/PageBanner";
import { GUIDES } from "@/lib/live/guides";
import { LIVE_NAV } from "@/lib/live/site";
import { pageMetadata } from "@/lib/seo";

// Live page www.vabrato.com/sitemap/ (same path): every page, grouped.
export const metadata = pageMetadata({
  title: "Sitemap | Vabrato Real Estate Services",
  description: "Every page on the Vabrato Real Estate Services website.",
  path: "/sitemap",
});

const MORE = [
  { label: "Home Valuation", href: "/home-valuation" },
  { label: "What is My Home Worth?", href: "/what-is-my-home-worth" },
  { label: "Find My Dream Home!", href: "/find-my-dream-home" },
  { label: "Help Me Relocate!", href: "/help-me-relocate" },
  { label: "Call Us", href: "/call-us" },
  { label: "Join free", href: "/join" },
  { label: "Sign in", href: "/sign-in" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Accessibility", href: "/accessibility" },
];

export default function Page() {
  return (
    <>
      <PageBanner title="Sitemap" />
      <LiveContainer>
        <div className="live-prose grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
          <ul>
            <li>
              <Link href="/">Home</Link>
            </li>
            {LIVE_NAV.map((n) => (
              <li key={n.href}>
                <a href={n.href}>{n.label}</a>
                {n.children && (
                  <ul className="mt-1">
                    {n.children.map((c) => (
                      <li key={c.href}>
                        <a href={c.href}>{c.label}</a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <ul>
            {Object.entries(GUIDES).map(([key, g]) => (
              <li key={key}>
                <a href={`/${key}`}>{g.title}</a>
                <ul className="mt-1">
                  {g.steps.map((s) => (
                    <li key={s.slug}>
                      <a href={`/${key}/${s.slug}`}>{s.title}</a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <ul>
            {MORE.map((m) => (
              <li key={m.href}>
                <a href={m.href}>{m.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </LiveContainer>
    </>
  );
}
