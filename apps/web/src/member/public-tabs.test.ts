import { describe, expect, it } from "vitest";
import { publicTabs } from "./public-tabs";

describe("publicTabs", () => {
  it("shows a buyer's bar on search and listing pages with Search current", () => {
    for (const p of ["/search", "/listing/FX-001"]) {
      const t = publicTabs(p, { role: "buyer", unreadMessages: 1 });
      expect(t?.map((i) => i.label)).toEqual(["Home", "Search", "Saved", "Messages", "More"]);
      expect(t?.filter((i) => i.current).map((i) => i.key)).toEqual(["search"]);
    }
  });
  it("highlights More for a seller, whose Search lives there", () => {
    expect(publicTabs("/search", { role: "seller", unreadMessages: 0 })?.filter((i) => i.current).map((i) => i.key)).toEqual(["more"]);
  });
  it("highlights More for a member who buys and sells: their five items have no Search", () => {
    const t = publicTabs("/listing/FX-001", { role: "both", unreadMessages: 0 });
    expect(t?.map((i) => i.label)).toEqual(["Buying", "Selling", "Documents", "Messages", "More"]);
    expect(t?.filter((i) => i.current).map((i) => i.key)).toEqual(["more"]);
  });
  it("badges unread messages, and shows no badge for none", () => {
    expect(publicTabs("/search", { role: "buyer", unreadMessages: 3 })?.find((i) => i.key === "messages")).toMatchObject({ count: 3, countLabel: "unread" });
    expect(publicTabs("/search", { role: "buyer", unreadMessages: 0 })?.find((i) => i.key === "messages")).not.toHaveProperty("count");
  });
  it("treats a trailing slash like the page itself", () => {
    expect(publicTabs("/search/", { role: "buyer", unreadMessages: 0 })).not.toBeNull();
    expect(publicTabs("/listing/FX-001/", { role: "buyer", unreadMessages: 0 })).not.toBeNull();
  });
  it("shows nothing on other public pages", () => {
    for (const p of ["/", "/about", "/searching", "/listing"]) expect(publicTabs(p, { role: "buyer", unreadMessages: 0 })).toBeNull();
  });
});
