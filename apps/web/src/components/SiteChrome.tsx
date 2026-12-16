import type { ReactNode } from "react";
import { JsonLd } from "@/components/JsonLd";
import { LiveFooter } from "@/components/live/LiveFooter";
import { LiveHeader } from "@/components/live/LiveHeader";
import { MemberQueryProvider } from "@/member/components/MemberQueryProvider";
import { MemberTabBar } from "@/member/components/MemberTabBar";
import { organizationJsonLd } from "@/lib/seo";

// vabrato.com chrome, in the www.vabrato.com design (header, menu, footer).
// Every page gets the broker disclosure and the Equal Housing Opportunity
// line in the footer (review item 2). Pages that show MLS data add
// <MlsAttribution> themselves (MLS-1). Shared by the (site) layout and the
// root not-found page, which renders outside any route group.

export function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <MemberQueryProvider>
      <a
        href="#main"
        className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:left-4 focus-visible:top-4 focus-visible:z-50 focus-visible:bg-white focus-visible:px-4 focus-visible:py-2 focus-visible:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
      >
        Skip to content
      </a>
      <LiveHeader />
      <main id="main" className="flex-1 overflow-x-clip">
        {children}
      </main>
      <LiveFooter />
      {/* Signed-in members keep their portal bar on search and listing pages (phones only). */}
      <MemberTabBar />
      <JsonLd data={organizationJsonLd()} />
    </MemberQueryProvider>
  );
}
