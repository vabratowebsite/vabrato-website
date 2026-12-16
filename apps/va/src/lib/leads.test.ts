import { describe, expect, it } from "vitest";
import { filterHref, fmtDuration, leadView, medianDuration, parseLeadFilters, payloadRows } from "./leads";

describe("leads helpers", () => {
  it("parses inbox filters, ignoring unknown values", () => {
    expect(parseLeadFilters({})).toEqual({ view: "new", kind: null, site: null });
    expect(parseLeadFilters({ view: "all", kind: "tour", site: "sancarloslife" })).toEqual({ view: "all", kind: "tour", site: "sancarloslife" });
    expect(parseLeadFilters({ view: "everything", kind: "'; drop", site: "x" })).toEqual({ view: "new", kind: null, site: null });
  });

  it("builds filter links that keep the other filters", () => {
    const f = parseLeadFilters({ view: "mine", kind: "tour" });
    expect(filterHref(f, { site: "vabrato" })).toBe("/leads?view=mine&kind=tour&site=vabrato");
    expect(filterHref(f, { view: "new", kind: null })).toBe("/leads");
  });

  it("shows known request details only", () => {
    expect(payloadRows({ tourDate: "2026-11-15", tourMode: "video", secret: "x", address: "" })).toEqual([
      { label: "Preferred day", value: "2026-11-15" },
      { label: "Tour type", value: "Video tour" },
    ]);
    expect(payloadRows(null)).toEqual([]);
  });

  it("formats and medians durations", () => {
    expect(fmtDuration(4_200)).toBe("4 s");
    expect(fmtDuration(185_000)).toBe("3 min");
    expect(fmtDuration(7_500_000)).toBe("2 h 5 min");
    const t = (s: number) => new Date(Date.UTC(2026, 10, 11, 0, 0, s)).toISOString();
    expect(medianDuration([{ start: t(0), end: t(10) }, { start: t(0), end: t(30) }, { start: t(0), end: null }])).toBe(20_000);
    expect(medianDuration([{ start: t(0), end: null }])).toBeNull();
  });
});

describe("lead view (redesign stage 4)", () => {
  it("gives the table and the phone cards the same view of a lead", () => {
    const base = { id: "L1", kind: "tour", name: "Jordan Lee", email: "j@example.test", site: "sancarloslife", status: "assigned", created_at: "2026-11-11T17:40:00Z", assigned_to: "me", first_reply_at: null, escalated_at: "2026-11-11T19:00:00Z" };
    const owners = new Map([["o1", "Viv Kelvin (sample)"]]);
    expect(leadView(base, "me", owners, new Date("2026-11-11T20:00:00Z"))).toEqual({
      id: "L1",
      href: "/leads/L1",
      name: "J. Lee",
      kind: "Tour request",
      site: "homes.sancarloslife.com",
      owner: "You",
      received: "9:40 AM",
      status: { label: "In progress", tone: "gold" },
      escalated: true,
    });
    expect(leadView({ ...base, assigned_to: "o1", status: "new", site: "vabrato", escalated_at: null }, "me", owners)).toMatchObject({ owner: "Viv Kelvin (sample)", site: "vabrato.com", status: { label: "New", tone: "red" }, escalated: false });
    expect(leadView({ ...base, assigned_to: null, status: "closed" }, "me", owners)).toMatchObject({ owner: "Unassigned", status: { label: "Closed", tone: "outline" }, escalated: true });
    expect(leadView({ ...base, assigned_to: "gone", first_reply_at: "2026-11-11T19:30:00Z" }, "me", owners)).toMatchObject({ owner: "Staff", escalated: false });
  });
});
