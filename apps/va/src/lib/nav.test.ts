import { describe, expect, it } from "vitest";
import { consoleHrefs, consoleMenu, consoleNav, signedInAs } from "./nav";

const TODAY = ["/", "/leads", "/members", "/messages", "/listings", "/open-houses", "/mls", "/assistant", "/content", "/featured", "/reports", "/stats", "/cmas", "/presentations", "/deals", "/vendors", "/profile", "/settings"];

describe("console menu", () => {
  it("has five tabs and eight sidebar rows", () => {
    const m = consoleMenu("today");
    expect(m.tabs.map((i) => `${i.label} ${i.href}`)).toEqual(["Today /", "Leads /leads", "Deals /deals", "Messages /messages", "More /more"]);
    expect(m.side.map((i) => `${i.label} ${i.href}`)).toEqual(["Today /", "Leads /leads", "Members /members", "Messages /messages", "Listings /listings", "Deals /deals", "Reports /reports", "Website /content"]);
  });
  it("loses no destination of today's menu", () => {
    const now = new Set(consoleHrefs());
    expect(TODAY.filter((h) => !now.has(h))).toEqual([]);
  });
  it.each([
    ["today", "today", "today"], ["vendors", "deals", "deals-section"], ["members", "more", "members"],
    ["mls", "more", "listings-section"], ["stats", "more", "reports-section"], ["featured", "more", "website-section"],
  ] as const)("on %s the tab is %s and the sidebar row is %s", (page, tab, row) => {
    const m = consoleMenu(page);
    expect(m.tabs.filter((i) => i.current).map((i) => i.key)).toEqual([tab]);
    expect(m.side.filter((i) => i.current).map((i) => i.key)).toEqual([row]);
  });
  it("highlights no sidebar row on Assistant, My profile, Settings or More", () => {
    for (const p of ["assistant", "profile", "settings", "more"] as const) expect(consoleMenu(p).side.some((i) => i.current)).toBe(false);
  });
  it("gives each section its pages and marks the current one", () => {
    expect(consoleMenu("stats").sections.map((i) => `${i.label}${i.current ? "*" : ""}`)).toEqual(["Seller reports", "Market stats*", "CMAs", "Presentations"]);
    expect(consoleMenu("open-houses").sections.map((i) => i.href)).toEqual(["/listings", "/open-houses", "/mls"]);
    expect(consoleMenu("vendors").sections.map((i) => i.href)).toEqual(["/deals", "/vendors"]);
    expect(consoleMenu("featured").sections.map((i) => i.href)).toEqual(["/content", "/featured"]);
    expect(consoleMenu("leads").sections).toEqual([]);
  });
  it("lists on More only what the tabs do not reach", () => {
    const m = consoleMenu("more");
    const tabs = new Set(m.tabs.map((i) => i.href));
    expect(m.more.flatMap((g) => g.items).filter((i) => tabs.has(i.href))).toEqual([]);
    expect(m.more.flatMap((g) => g.items).map((i) => i.href)).toEqual(expect.arrayContaining(["/members", "/assistant", "/profile", "/settings"]));
  });
});

describe("console menu details", () => {
  it("badges new leads on the tab and the sidebar row, read as \"4 new\"", () => {
    const m = consoleMenu("today", { newLeads: 4 });
    for (const list of [m.tabs, m.side]) {
      const leads = list.find((i) => i.key === "leads");
      expect(leads?.count).toBe(4);
      expect(leads?.countLabel).toBe("new");
    }
  });

  it("badges unread messages only when there are some", () => {
    const messages = (n?: number) => consoleMenu("today", { unreadMessages: n }).side.find((i) => i.key === "messages");
    expect(messages(3)?.count).toBe(3);
    expect(messages(3)?.countLabel).toBe("unread");
    expect(messages(0)).not.toHaveProperty("count");
    expect(messages()).not.toHaveProperty("count");
  });

  it("marks nothing current when the page is not a menu page", () => {
    const m = consoleMenu(null);
    expect([...m.tabs, ...m.side, ...m.sections].some((i) => i.current)).toBe(false);
    expect(m.sections).toEqual([]);
  });

  it("gives every More row a one-line description and no badge", () => {
    const rows = consoleMenu("more", { newLeads: 2, unreadMessages: 2 }).more.flatMap((g) => g.items);
    expect(rows.filter((i) => !i.description).map((i) => i.label)).toEqual([]);
    expect(rows.some((i) => i.count)).toBe(false);
    expect(rows.some((i) => i.current)).toBe(false);
  });

  it("names the More groups", () => {
    expect(consoleMenu("more").more.map((g) => `${g.label}: ${g.items.map((i) => i.label).join(", ")}`)).toEqual([
      "People: Members",
      "Listings: Our listings, Open houses, MLS sync",
      "Reports: Seller reports, Market stats, CMAs, Presentations",
      "Website: Content, Featured listings",
      "Assistant: Assistant",
      "Account: My profile, Settings",
    ]);
  });

  it("links every destination exactly once in consoleHrefs", () => {
    const hrefs = consoleHrefs();
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).toContain("/more");
  });

  it("labels the signed-in person", () => {
    expect(signedInAs("Mark Martinho", "m@example.test", "admin")).toBe("Mark Martinho · Admin");
    expect(signedInAs(" ", "va@example.test", "va")).toBe("va@example.test · VA");
  });
});

// The old grouped list stays tested until the shell stops using it (Task 10).
describe("console nav (old list)", () => {
  it("lists the existing pages in Staff, Website, Reports, Transactions and Account groups", () => {
    const nav = consoleNav("deals");
    expect(nav.map((g) => g.label)).toEqual(["Staff", "Website", "Reports", "Transactions", "Account"]);
    expect(nav.flatMap((g) => g.items.map((i) => i.href))).toEqual([
      "/",
      "/leads",
      "/members",
      "/messages",
      "/listings",
      "/open-houses",
      "/mls",
      "/assistant",
      "/content",
      "/featured",
      "/reports",
      "/stats",
      "/cmas",
      "/presentations",
      "/deals",
      "/vendors",
      "/profile",
      "/settings",
    ]);
    expect(nav.flatMap((g) => g.items).filter((i) => i.current).map((i) => i.key)).toEqual(["deals"]);
  });
});
