import type { NextConfig } from "next";
import { LEGACY_POSTS } from "./src/lib/live/legacy-posts";

const nextConfig: NextConfig = {
  transpilePackages: ["@vabrato/ai", "@vabrato/db", "@vabrato/lib", "@vabrato/mls", "@vabrato/ui"],
  // Next 15 streams generateMetadata output into <body> for most user agents.
  // Every agent gets it in <head> instead, so titles, descriptions and
  // canonicals are in the first HTML for all crawlers and link previews.
  htmlLimitedBots: /.*/,
  // Not indexed until launch (S9). The site is public on vercel.app for
  // review, so every response (pages, files, images, feeds) also says
  // noindex, on top of the noindex meta tag and the robots.txt block.
  // Remove at launch, together with those two.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }];
  },
  async redirects() {
    // Every www.vabrato.com address keeps working after the cutover. Pages
    // that kept their path (/buyers/..., /sellers/..., /financing/...,
    // /home-valuation, /explore, /latest-video, /vlogs, /call-us, /sitemap,
    // /testimonials, /properties) need nothing here. (/explore used to
    // redirect to /neighborhoods; it is the live Explore page again.)
    const posts = LEGACY_POSTS.map((p) => p.slug).join("|");
    const permanent = true;
    return [
      { source: "/about-us", destination: "/about", permanent },
      { source: "/agent-details", destination: "/about", permanent },
      { source: "/agents/:slug", destination: "/team/:slug", permanent },
      { source: "/contact-us", destination: "/contact", permanent },
      { source: "/we-can-transform-your-home", destination: "/transform", permanent },
      { source: "/privacy-policy", destination: "/privacy", permanent },
      { source: "/testimonials/:slug", destination: "/testimonials", permanent },
      { source: "/blog", destination: "/insights", permanent },
      // Some old posts link to each other as /blog/<post>.
      { source: "/blog/:slug", destination: "/insights/:slug", permanent },
      { source: "/category/:slug*", destination: "/insights", permanent },
      { source: "/tag/:slug*", destination: "/insights", permanent },
      { source: "/author/:slug*", destination: "/insights", permanent },
      { source: `/:slug(${posts})`, destination: "/insights/:slug", permanent },
      // iHomefinder / listing pages: the MLS search and our listings replace them.
      { source: "/for-sale", destination: "/properties", permanent },
      { source: "/sold-listings", destination: "/properties#sold", permanent },
      { source: "/sold-featured-listing", destination: "/properties#sold", permanent },
      { source: "/featured-properties", destination: "/properties", permanent },
      { source: "/properties-2-2", destination: "/properties", permanent },
      { source: "/listing-report/:path*", destination: "/properties", permanent },
      { source: "/listings/:path*", destination: "/properties", permanent },
      { source: "/homes-for-sale-sold-details/:path*", destination: "/properties#sold", permanent },
      { source: "/homes-for-sale-details/:path*", destination: "/search", permanent },
      { source: "/homes-for-sale-results/:path*", destination: "/search", permanent },
      { source: "/homes-for-sale-search/:path*", destination: "/search", permanent },
      { source: "/property-:kind/:slug*", destination: "/properties", permanent },
      // WordPress test pages and event-plugin leftovers.
      { source: "/:slug(test-baf|testing|testing-page|test-page)", destination: "/", permanent },
      { source: "/venue/:slug*", destination: "/", permanent },
      { source: "/organizer/:slug*", destination: "/", permanent },
    ];
  },
};

export default nextConfig;
