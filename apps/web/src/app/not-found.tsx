import { NotFoundBody } from "@/components/NotFoundBody";
import { SiteChrome } from "@/components/SiteChrome";

// URLs that match no vabrato.com route render outside any route group, so
// this adds the site chrome (footer disclosure and Equal Housing logo).
//
// Keep this page free of request data (headers(), cookies()). Next renders
// the root not-found page as part of every page, so reading the request here
// turns the whole public site dynamic and its 15-minute cache is lost.
// homes.sancarloslife.com never reaches this page: every path on that host is
// rewritten under /scl (middleware), where app/(sancarloslife)/not-found.tsx
// and scl/[...rest] handle it.
export const metadata = { title: "Page not found | Vabrato", robots: { index: false, follow: false } };

export default function RootNotFound() {
  return (
    <SiteChrome>
      <NotFoundBody />
    </SiteChrome>
  );
}
