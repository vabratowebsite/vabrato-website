import { Button } from "@vabrato/ui/web";
import { LiveContainer, PageBanner } from "@/components/live/PageBanner";
import { pageMetadata } from "@/lib/seo";

// Live page www.vabrato.com/explore/ (Blog, Vlogs, Latest Video), plus the
// new site's guides and neighborhoods.
export const metadata = pageMetadata({
  title: "Explore | Vabrato Real Estate Services",
  description:
    "Vabrato's blog, vlogs and latest videos, plus guides for buyers, sellers and financing and Peninsula neighborhoods.",
  path: "/explore",
});

const LINKS = [
  { label: "Blog", href: "/insights" },
  { label: "Vlogs", href: "/vlogs" },
  { label: "Latest Video", href: "/latest-video" },
  { label: "Neighborhoods", href: "/neighborhoods" },
  { label: "Buyers", href: "/buyers" },
  { label: "Sellers", href: "/sellers" },
  { label: "Financing", href: "/financing" },
];

export default function Page() {
  return (
    <>
      <PageBanner title="Explore" />
      <LiveContainer>
        <ul className="flex flex-wrap gap-5">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Button href={l.href}>{l.label}</Button>
            </li>
          ))}
        </ul>
      </LiveContainer>
    </>
  );
}
