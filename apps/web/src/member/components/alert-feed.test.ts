import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FeedItem } from "../alerts";
import { AlertFeed } from "./AlertFeed";

const ITEM_OTHER_BROKER: FeedItem = {
  id: 1,
  kind: "price_drop",
  label: "Price drop",
  tone: "green",
  title: "12 Fictional Ave, Belmont (sample)",
  href: "/listing/FX-001/12-fictional-ave-belmont",
  price: "$1,950,000",
  search: null,
  broker: "Sample Realty (fictional)",
  at: "2026-12-15T18:00:00Z",
  seen: false,
  listingKey: "FX-001",
};

describe("AlertFeed (redesign stage 5)", () => {
  it("marks another broker's listing with the IDX mark, and its link is at least 24 px tall", () => {
    const html = renderToStaticMarkup(createElement(AlertFeed, { items: [ITEM_OTHER_BROKER], emptyText: "" }));
    expect(html).toMatch(/aria-label="IDX listing"/);
    expect(html).toMatch(/Listing courtesy of Sample Realty \(fictional\)/);
    expect(html).toMatch(/<a href="\/listing\/[^"]+" class="[^"]*min-h-\[24px\]/);
  });
  it("our own listing carries no IDX mark", () => {
    const html = renderToStaticMarkup(createElement(AlertFeed, { items: [{ ...ITEM_OTHER_BROKER, broker: null }], emptyText: "" }));
    expect(html).not.toMatch(/IDX listing/);
  });
});
