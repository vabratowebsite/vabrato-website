import { describe, expect, it } from "vitest";
import type { SearchRow } from "@/lib/public/listings";
import type { FeedItem } from "./alerts";
import { greeting, isNewBuyer, openTourCount, orderPursuits, pursuingCount, pursuitViews, type TrackedHome } from "./buyer";

const DB = "https://db.example.co";
const home = (id: string, status: string, listing_key: string | null = null): TrackedHome => ({ id, address: `${id} Sample St (sample)`, status, listing_key });
const card = (listing_key: string, over: Partial<SearchRow> = {}): SearchRow => ({
  listing_key,
  listing_id: null,
  standard_status: "Active",
  property_type: "Residential",
  property_sub_type: "Single Family Residence",
  list_price: 2395000,
  street: null,
  city: "San Carlos",
  postal_code: "94070",
  bedrooms_total: 3,
  bathrooms_total: 2,
  living_area: 1640,
  latitude: null,
  longitude: null,
  list_office_name: "Vabrato Real Estate Services",
  is_own_listing: true,
  address_display: true,
  on_market_date: null,
  modification_ts: "2026-12-10T00:00:00Z",
  photo_url: "https://photos.example.com/1.jpg",
  photo_storage_path: null,
  next_open_house_start: null,
  next_open_house_end: null,
  total_count: 1,
  ...over,
});
const alert = (id: number, listingKey: string, kind: FeedItem["kind"], label: string, tone: FeedItem["tone"]): FeedItem => ({
  id,
  kind,
  label,
  tone,
  title: "t",
  href: null,
  price: null,
  search: null,
  broker: null,
  at: "2026-12-15T00:00:00Z",
  seen: false,
  listingKey,
});

describe("buyer home helpers (redesign stage 3)", () => {
  it("greets by the time of day in California", () => {
    expect(greeting("Jordan", new Date("2026-12-16T17:00:00Z"))).toBe("Good morning, Jordan"); // 9 AM PT
    expect(greeting("Jordan", new Date("2026-12-16T21:00:00Z"))).toBe("Good afternoon, Jordan"); // 1 PM PT
    expect(greeting("Jordan", new Date("2026-12-17T03:00:00Z"))).toBe("Good evening, Jordan"); // 7 PM PT
    expect(greeting(undefined, new Date("2026-12-17T03:00:00Z"))).toBe("Good evening");
  });

  it("puts homes still pursued first, then purchased, then lost, keeping newest first", () => {
    const homes = [home("a", "lost"), home("b", "toured"), home("c", "purchased"), home("d", "watching")];
    expect(orderPursuits(homes).map((h) => h.id)).toEqual(["b", "d", "c", "a"]);
    expect(pursuingCount(homes)).toBe(2);
  });

  it("counts open tour requests and spots a buyer with nothing yet", () => {
    expect(openTourCount([{ tour_status: "requested" }, { tour_status: "confirmed" }, { tour_status: null }, { tour_status: "completed" }, { tour_status: "declined" }])).toBe(3);
    expect(isNewBuyer({ saved: 0, searches: 0, tracked: 0, tours: 0 })).toBe(true);
    expect(isNewBuyer({ saved: 0, searches: 0, tracked: 0, tours: 1 })).toBe(false);
  });

  it("builds a card from the listing: photo, price line, badges, step", () => {
    const [v] = pursuitViews(
      [home("p1", "offer_made", "L1")],
      [card("L1", { next_open_house_start: "2026-12-20T21:00:00Z", next_open_house_end: "2026-12-21T00:00:00Z" })],
      [alert(9, "L1", "price_drop", "Price reduced", "red"), alert(8, "L1", "price_change", "Price changed", "gold")],
      DB,
    );
    expect(v).toEqual({
      id: "p1",
      href: "/my/pursuing/p1",
      title: "p1 Sample St (sample)",
      photo: { src: "https://photos.example.com/1.jpg", alt: "" },
      badges: [
        { label: "Price reduced", tone: "red" },
        { label: "Open Sun 1–4 PM", tone: "navy" },
      ],
      priceLine: "$2,395,000 · 3 bd · 2 ba",
      step: "Offer made",
      statusLabel: "Offer made",
      courtesy: null,
    });
  });

  it("names another broker, and shows no photo or price without a live card", () => {
    const [other, gone, typed, lost] = pursuitViews(
      [home("p1", "toured", "L1"), home("p2", "watching", "GONE"), home("p3", "watching"), home("p4", "lost", "L4")],
      [card("L1", { is_own_listing: false, list_office_name: "Example Realty (fictional)", photo_url: "https://fixture.invalid/x.jpg" }), card("L4")],
      [alert(1, "OTHER", "price_drop", "Price reduced", "red")],
      DB,
    );
    expect(other!.courtesy).toBe("Example Realty (fictional)");
    expect(other!.photo).toBeNull(); // the photo did not resolve
    expect(other!.badges).toEqual([]); // the alert was for another home
    for (const v of [gone!, typed!]) expect([v.photo, v.priceLine, v.courtesy]).toEqual([null, null, null]);
    expect([lost!.step, lost!.statusLabel]).toEqual([null, "Lost"]);
  });
});
