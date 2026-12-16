import { describe, expect, it } from "vitest";
import { initials, memberHrefs, memberNav, memberSections, memberTab } from "./nav";

const ALL = { vow: true, assistant: true, todos: true, drafts: true, flyers: true } as const;
const labels = (r: Parameters<typeof memberNav>[0]) => memberNav(r).primary.map((i) => `${i.label} ${i.href}`);

describe("member primary items", () => {
  it("gives each role exactly five", () => {
    expect(labels("seller")).toEqual(["My sale /my/seller", "Activity /my/seller/performance", "Documents /my/documents", "Messages /my/messages", "More /my/more"]);
    expect(labels("buyer")).toEqual(["Home /my/buyer", "Search /search", "Saved /my/saved", "Messages /my/messages", "More /my/more"]);
    expect(labels("both")).toEqual(["Buying /my/buyer", "Selling /my/seller", "Documents /my/documents", "Messages /my/messages", "More /my/more"]);
    expect(memberNav("both", ALL).primary).toHaveLength(5);
  });
  it("badges unread messages with the word unread", () => {
    const m = memberNav("buyer", { unreadMessages: 2 }).primary.find((i) => i.key === "messages");
    expect(m).toMatchObject({ count: 2, countLabel: "unread" });
    expect(memberNav("buyer").primary.find((i) => i.key === "messages")).not.toHaveProperty("count");
  });
});

describe("nothing is lost", () => {
  // Today's menu, every flag on (portalNav before this change).
  const TODAY = {
    buyer: ["/my/buyer", "/my/saved", "/my/searches", "/my/compare", "/my/tours", "/my/documents", "/my/messages", "/my/assistant", "/my/todos", "/my/drafts", "/search", "/my/sold", "/my/account"],
    seller: ["/my/seller", "/my/seller/performance", "/sell", "/transform", "/my/documents", "/my/messages", "/my/assistant", "/my/todos", "/my/drafts", "/my/flyers", "/search", "/my/account"],
    both: ["/my/buyer", "/my/saved", "/my/searches", "/my/compare", "/my/tours", "/my/seller", "/my/seller/performance", "/sell", "/transform", "/my/documents", "/my/messages", "/my/assistant", "/my/todos", "/my/drafts", "/my/flyers", "/search", "/my/sold", "/my/account"],
  } as const;
  it.each(["buyer", "seller", "both"] as const)("%s reaches every destination of today's menu", (role) => {
    const now = new Set(memberHrefs(role, ALL));
    expect(TODAY[role].filter((h) => !now.has(h))).toEqual([]);
  });
  it("keeps the flag rules", () => {
    for (const role of ["buyer", "seller", "both"] as const) expect(memberHrefs(role)).not.toContain("/my/assistant");
    expect(memberHrefs("seller", { vow: true })).not.toContain("/my/sold");
    expect(memberHrefs("buyer", { vow: true })).toContain("/my/sold");
    expect(memberHrefs("buyer", { assistant: true, flyers: true })).not.toContain("/my/flyers");
    expect(memberHrefs("seller", { flyers: true })).toContain("/my/flyers");
  });
  it("lists nothing on More that is already a primary item", () => {
    for (const role of ["buyer", "seller", "both"] as const) {
      const { primary, more } = memberNav(role, ALL);
      const p = new Set(primary.map((i) => i.href));
      expect(more.flatMap((g) => g.items).filter((i) => p.has(i.href))).toEqual([]);
    }
  });
});

describe("the current primary item", () => {
  it.each([
    ["seller", "seller", "seller"], ["seller", "seller-performance", "seller-performance"], ["seller", "account", "more"], ["seller", "flyers", "more"],
    ["buyer", "buyer", "buyer"], ["buyer", "searches", "saved"], ["buyer", "compare", "saved"], ["buyer", "tours", "more"], ["buyer", "sold", "more"], ["buyer", "documents", "more"],
    ["both", "buyer", "buyer"], ["both", "seller", "seller"], ["both", "saved", "more"], ["both", "seller-performance", "more"], ["both", "more", "more"],
  ] as const)("%s on %s highlights %s", (role, page, tab) => {
    expect(memberTab(role, page)).toBe(tab);
    expect(memberNav(role, ALL).primary.filter((i) => i.key === tab)).toHaveLength(1);
  });
  it("highlights nothing on the alerts page", () => {
    expect(memberTab("buyer", "alerts")).toBeNull();
  });
});

describe("section rows", () => {
  it("groups Saved for buyers", () => {
    expect(memberSections("buyer", "compare").map((i) => i.href)).toEqual(["/my/saved", "/my/searches", "/my/compare"]);
    expect(memberSections("both", "saved")).toHaveLength(3);
  });
  it("groups the assistant pages that are on, and needs two of them", () => {
    expect(memberSections("seller", "todos", ALL).map((i) => i.href)).toEqual(["/my/assistant", "/my/todos", "/my/drafts", "/my/flyers"]);
    expect(memberSections("buyer", "assistant", ALL).map((i) => i.href)).toEqual(["/my/assistant", "/my/todos", "/my/drafts"]);
    expect(memberSections("buyer", "assistant", { assistant: true })).toEqual([]);
  });
  it("has no row elsewhere", () => {
    expect(memberSections("seller", "seller", ALL)).toEqual([]);
  });
});

describe("initials", () => {
  it("uses the first and last name, and falls back to the email", () => {
    expect(initials("Jordan Lee Example", "j@example.test")).toBe("JE");
    expect(initials("", "avery@example.test")).toBe("A");
  });
});
