import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListingPhotoStrip } from "./ListingPhotoStrip";

const p = (n: number) => ({ src: `https://photos.example.com/${n}.jpg`, alt: `Listing photo ${n}` });

describe("ListingPhotoStrip", () => {
  it("shows up to four photos, lazily, and links to the listing page", () => {
    const out = renderToStaticMarkup(createElement(ListingPhotoStrip, { photos: [p(2), p(3), p(4), p(5), p(6)], href: "/listing/L1/88-fictional-dr-san-carlos" }));
    expect(out.match(/<img /g)).toHaveLength(4);
    expect(out).toContain('loading="lazy"');
    expect(out).toContain('alt="Listing photo 5"');
    expect(out).not.toContain("6.jpg");
    expect(out).toMatch(/href="\/listing\/L1\/88-fictional-dr-san-carlos"[^>]*>View the listing/);
  });
  it("renders nothing without photos, and no link without a page", () => {
    expect(renderToStaticMarkup(createElement(ListingPhotoStrip, { photos: [], href: "/listing/L1/x" }))).toBe("");
    expect(renderToStaticMarkup(createElement(ListingPhotoStrip, { photos: [p(2)], href: null }))).not.toContain("View the listing");
  });
});
