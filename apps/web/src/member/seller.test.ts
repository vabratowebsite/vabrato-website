import { describe, expect, it, vi } from "vitest";
import { activityBars, closingCountdown, closingHeadline, coeLine, listingPhotos, pacificToday, pickDeal, saleProgress, sellerListing, sortTodos, timelineItems, type SellerDeal } from "./seller";

const deal = (id: string, status: SellerDeal["status"] = "active"): SellerDeal => ({
  id,
  address: `${id} Fictional Dr`,
  ratification_date: "2026-11-04",
  days_to_close: 21,
  rent_back_days: 0,
  sale_price: null,
  status,
  listing_key: null,
  is_test: false,
});

describe("seller portal helpers", () => {
  it("counts down to closing", () => {
    expect(closingHeadline(deal("a"), "2026-11-25", "2026-11-10")).toBe("15 days to closing");
    expect(closingHeadline(deal("a"), "2026-11-11", "2026-11-10")).toBe("1 day to closing");
    expect(closingHeadline(deal("a"), "2026-11-10", "2026-11-10")).toBe("Closing today");
    expect(closingHeadline(deal("a", "closed"), "2026-11-10", "2026-11-20")).toBe("Closed");
  });

  it("shows a requested deal only when it's one of the member's", () => {
    const deals = [deal("a"), deal("b")];
    expect(pickDeal(deals, "b")?.id).toBe("b");
    expect(pickDeal(deals, "someone-elses")?.id).toBe("a");
    expect(pickDeal([], "b")).toBeNull();
  });

  it("maps milestones to done / next / upcoming", () => {
    const items = timelineItems({
      coe: "2026-11-25",
      nextIndex: 1,
      milestones: [
        { key: "ratified", label: "Contract ratified", date: "2026-11-04", complete: true },
        { key: "contingency:appraisal", label: "Appraisal contingency removal", date: "2026-11-14", complete: false },
        { key: "coe", label: "Close of escrow", date: "2026-11-25", complete: false },
      ],
    });
    expect(items.map((i) => i.state)).toEqual(["done", "next", "upcoming"]);
  });

  it("scales activity bars to the busiest week", () => {
    const w = (week_start: string, views: number) => ({ week_start, views, saves: 0, tour_requests: 0, open_house_signins: 0 });
    expect(activityBars([w("2026-10-19", 0), w("2026-10-26", 50), w("2026-11-02", 100)])).toEqual([
      { label: "Oct 19", value: 0, pct: 0 },
      { label: "Oct 26", value: 50, pct: 50 },
      { label: "Nov 2", value: 100, pct: 100 },
    ]);
    expect(activityBars([w("2026-10-19", 0)])[0]!.pct).toBe(0);
  });

  it("uses California's date, not the server's", () => {
    expect(pacificToday(new Date("2026-11-11T05:00:00Z"))).toBe("2026-11-10");
    expect(pacificToday(new Date("2026-11-11T09:00:00Z"))).toBe("2026-11-11");
  });
});

const DB = "https://db.example.co";
const m = (sort_order: number, url: string | null, short_description: string | null = null, storage_path: string | null = null) => ({
  media_key: `k${sort_order}`,
  sort_order,
  url,
  storage_path,
  short_description,
  width: null,
  height: null,
});
const media = [
  m(2, "https://photos.example.com/2.jpg"),
  m(1, "https://photos.example.com/1.jpg", "Front of the home"),
  m(3, "https://fixture.invalid/3.jpg"),
  m(4, null, null, "L1/4.jpg"),
  m(5, "http://photos.example.com/5.jpg"),
  m(6, "https://photos.example.com/6.jpg"),
  m(7, "https://photos.example.com/7.jpg"),
  m(8, "https://photos.example.com/8.jpg"),
];

describe("seller home helpers (redesign stage 2)", () => {
  it("splits the countdown into the big number and its words, matching the headline", () => {
    const cases = [
      ["active", "2026-11-25", "2026-11-10"],
      ["active", "2026-11-11", "2026-11-10"],
      ["active", "2026-11-10", "2026-11-10"],
      ["active", "2026-11-09", "2026-11-10"],
      ["closed", "2026-11-10", "2026-11-20"],
      ["cancelled", "2026-11-10", "2026-11-01"],
    ] as const;
    expect(cases.map(([s, coe, today]) => closingCountdown(deal("a", s), coe, today))).toEqual([
      { count: "15", text: "days to closing" },
      { count: "1", text: "day to closing" },
      { count: null, text: "Closing today" },
      { count: null, text: "Closing in progress" },
      { count: null, text: "Closed" },
      { count: null, text: "Sale cancelled" },
    ]);
    for (const [s, coe, today] of cases) {
      const c = closingCountdown(deal("a", s), coe, today);
      expect([c.count, c.text].filter(Boolean).join(" ")).toBe(closingHeadline(deal("a", s), coe, today));
    }
  });

  it("names the closing day in full", () => {
    expect(coeLine("active", "2026-12-30")).toBe("Closing Wednesday, December 30");
    expect(coeLine("closed", "2026-12-30")).toBe("Close of escrow Wednesday, December 30");
    expect(coeLine("cancelled", "2026-12-30")).toBeNull();
  });

  it("counts steps done and names the next one", () => {
    const milestones = [
      { key: "ratified", label: "Contract ratified", date: "2026-11-04", complete: true },
      { key: "contingency:appraisal", label: "Appraisal contingency removal", date: "2026-11-13", complete: false },
      { key: "coe", label: "Close of escrow", date: "2026-11-25", complete: false },
    ];
    expect(saleProgress({ coe: "2026-11-25", nextIndex: 1, milestones })).toEqual({
      done: 1,
      total: 3,
      next: { title: "Appraisal contingency removal", date: "Fri, Nov 13" },
    });
    expect(saleProgress({ coe: "2026-11-25", nextIndex: -1, milestones: milestones.map((x) => ({ ...x, complete: true })) })).toEqual({ done: 3, total: 3, next: null });
    expect(saleProgress({ coe: "2026-11-25", nextIndex: -1, milestones: [] })).toBeNull();
  });

  it("shows no progress for a cancelled sale", () => {
    const milestones = [{ key: "ratified", label: "Contract ratified", date: "2026-11-04", complete: true }];
    expect(saleProgress({ coe: "2026-11-25", nextIndex: -1, milestones }, "cancelled")).toBeNull();
    expect(saleProgress({ coe: "2026-11-25", nextIndex: -1, milestones }, "closed")).toEqual({ done: 1, total: 1, next: null });
  });

  it("lists open to-dos first, each group by due date", () => {
    const t = (title: string, due_date: string, done: boolean) => ({ title, due_date, done });
    expect(sortTodos([t("B", "2026-11-20", true), t("C", "2026-11-18", false), t("A", "2026-11-12", false), t("D", "2026-11-01", true)]).map((x) => x.title)).toEqual(["A", "C", "D", "B"]);
  });

  it("takes the hero and up to four more photos, only through resolveListingPhoto", () => {
    expect(listingPhotos({ is_own_listing: true, mls_media: media }, DB)).toEqual({
      hero: { src: "https://photos.example.com/1.jpg", alt: "Front of the home" },
      strip: [
        { src: "https://photos.example.com/2.jpg", alt: "Listing photo 2" },
        { src: `${DB}/storage/v1/object/public/mls-photos/L1/4.jpg`, alt: "Listing photo 3" },
        { src: "https://photos.example.com/6.jpg", alt: "Listing photo 4" },
        { src: "https://photos.example.com/7.jpg", alt: "Listing photo 5" },
      ],
    });
  });

  it("shows no photos for another broker's listing, a missing listing, or photos that do not resolve", () => {
    const none = { hero: null, strip: [] };
    expect(listingPhotos({ is_own_listing: false, mls_media: media }, DB)).toEqual(none);
    expect(listingPhotos(null, DB)).toEqual(none);
    expect(listingPhotos({ is_own_listing: true, mls_media: [m(1, "https://fixture.invalid/1.jpg"), m(2, "http://photos.example.com/2.jpg")] }, DB)).toEqual(none);
  });

  it("reads the listing best effort: a failed read leaves the page without photos", async () => {
    const empty = { hero: null, strip: [], href: null };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      await sellerListing(null, async () => {
        throw new Error("not called");
      }, DB),
    ).toEqual(empty);
    expect(
      await sellerListing("L1", async () => {
        throw new Error("listing query failed");
      }, DB),
    ).toEqual(empty);
    expect(quiet).toHaveBeenCalledTimes(1);
    expect(await sellerListing("L1", async () => null, DB)).toEqual(empty);
    quiet.mockRestore();
  });
});
