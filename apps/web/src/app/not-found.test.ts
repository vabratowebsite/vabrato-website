import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RootNotFound from "./not-found";

// Next renders the root not-found page as part of EVERY page (it is passed
// into the layout as a prop). If it reads the request (headers, cookies),
// every public page is rendered per visit and the 15-minute cache is lost.
// These tests run with no request, so any such read throws.

const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1] ?? "");

describe("root not-found page", () => {
  it("renders without a request, so it cannot make every page dynamic", async () => {
    const element = (await Promise.resolve((RootNotFound as () => ReactElement | Promise<ReactElement>)())) as ReactElement;
    const html = renderToStaticMarkup(element);
    expect(html).toContain("We couldn&#x27;t find that page");
    // vabrato.com chrome: the footer's Equal Housing line and the search link.
    expect(html).toContain("Equal Housing Opportunity");
    expect(hrefs(html)).toContain("/search");
  });
});

describe("homes.sancarloslife.com not-found pages", () => {
  it("shows the bare San Carlos variant when the whole host is off, with links that work there", async () => {
    const { default: SclGroupNotFound } = await import("./(sancarloslife)/not-found");
    const html = renderToStaticMarkup(createElement(SclGroupNotFound));
    expect(html).toContain('<main id="main"');
    expect(html).toContain("We couldn&#x27;t find that page");
    const links = hrefs(html);
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) expect(href === "/" || href.startsWith("https://vabrato.com/"), href).toBe(true);
  });

  it("sends unknown addresses on that host to its own not-found page instead of the vabrato.com one", async () => {
    const { default: SclCatchAll } = await import("./(sancarloslife)/scl/[...rest]/page");
    let thrown: unknown;
    try {
      SclCatchAll();
    } catch (e) {
      thrown = e;
    }
    expect((thrown as { digest?: string } | undefined)?.digest).toBe("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});
