import { describe, expect, it } from "vitest";
import { closingSoon, feedRows, fmtWhen, leadKindLabel, needsYouToday, openHousesWithin, shortName, waitingThreads } from "./today";

const NOW = new Date("2026-11-11T20:00:00Z"); // 12:00 PM Pacific

describe("Today helpers", () => {
  it("formats times in Pacific, with the date when not today", () => {
    expect(fmtWhen("2026-11-11T19:46:00Z", NOW)).toBe("11:46 AM");
    expect(fmtWhen("2026-11-10T10:17:00Z", NOW)).toBe("Nov 10, 2:17 AM");
    expect(fmtWhen(null, NOW)).toBe("never");
  });

  it("summarises the MLS feed, flagging stale or failed runs in words", () => {
    const rows = feedRows(
      { last_success_at: "2026-11-11T19:46:00Z", last_failure_at: null, last_status: "succeeded", stale: false },
      [
        { kind: "incremental", status: "succeeded", finished_at: "2026-11-11T19:46:00Z", counts: { upserted: 37, media: 212 } },
        { kind: "reconcile", status: "succeeded", finished_at: "2026-11-11T10:17:00Z", counts: { removed: 4 } },
      ],
      NOW,
    );
    expect(rows.map((r) => `${r.label}: ${r.value}`)).toEqual([
      "Sync health: OK",
      "Last incremental sync: 11:46 AM · OK",
      "Changed in last run: 37 listings · 212 photos",
      "Nightly reconcile: 2:17 AM · 4 removed",
    ]);
    expect(feedRows({ last_success_at: null, last_failure_at: null, last_status: null, stale: true }, [], NOW)[0]).toEqual({ label: "Sync health", value: "No successful sync yet", tone: "red" });
  });

  it("labels lead kinds and shortens names", () => {
    expect(leadKindLabel("open_house_signin")).toBe("Open-house sign-in");
    expect(shortName("Jordan Lee Example", "j@example.test")).toBe("J. Example");
    expect(shortName(null, "casey@example.test")).toBe("casey");
  });
});

const todo = (id: string, due_date: string | null, overdue: boolean) => ({ id, title: `To-do ${id}`, due_date, dueText: due_date, overdue, source: "manual", where: { href: `/deals/${id}`, label: `${id} Sample St (sample)` } });

describe("Today, stage 4", () => {
  it("counts only messages a member sent, oldest waiting first", () => {
    const people = new Map([["m1", { name: "Pat Member (sample)", role: "buyer" }], ["m2", { name: "Lee Member (sample)", role: "seller" }]]);
    const threads = waitingThreads(
      [
        { member_id: "m1", sender_id: "m1", created_at: "2026-11-11T18:00:00Z" },
        { member_id: "m1", sender_id: "m1", created_at: "2026-11-11T17:00:00Z" },
        { member_id: "m1", sender_id: "staff", created_at: "2026-11-11T19:00:00Z" },
        { member_id: "m2", sender_id: "m2", created_at: "2026-11-10T17:00:00Z" },
      ],
      people,
    );
    expect(threads).toEqual([
      { memberId: "m2", name: "Lee Member (sample)", role: "seller", count: 1, since: "2026-11-10T17:00:00Z" },
      { memberId: "m1", name: "Pat Member (sample)", role: "buyer", count: 2, since: "2026-11-11T17:00:00Z" },
    ]);
  });

  it("puts overdue to-dos first, then new leads, waiting members, and to-dos due today", () => {
    const r = needsYouToday({
      todos: [todo("a", "2026-11-11", false), todo("b", "2026-11-09", true), todo("c", "2026-11-13", false), todo("d", null, false)],
      leads: [{ id: "L1", kind: "tour", name: "Jordan Lee", email: "j@example.test", created_at: "2026-11-11T17:40:00Z" }],
      threads: [{ memberId: "m2", name: "Lee Member (sample)", role: "seller", count: 1, since: "2026-11-10T17:00:00Z" }],
      today: "2026-11-11",
      now: NOW,
    });
    expect(r.items.map((i) => [i.label, i.title, i.href])).toEqual([
      ["Overdue", "To-do b", "/deals/b"],
      ["New lead", "Tour request from J. Lee", "/leads/L1"],
      ["Waiting on you", "Lee Member (sample) is waiting on a reply", "/messages/m2"],
      ["Due today", "To-do a", "/deals/a"],
    ]);
    expect(r.items[1]!.detail).toBe("Received 9:40 AM");
    expect(r.laterThisWeek.map((t) => t.id)).toEqual(["c", "d"]);
    expect(r.more).toBe(0);
  });

  it("shows at most eight and counts the rest; nothing at all is fine", () => {
    const leads = Array.from({ length: 11 }, (_, i) => ({ id: `L${i}`, kind: "contact", name: null, email: `p${i}@example.test`, created_at: `2026-11-1${i % 2}T17:00:00Z` }));
    const r = needsYouToday({ todos: [], leads, threads: [], today: "2026-11-11", now: NOW });
    expect([r.items.length, r.more]).toEqual([8, 3]);
    expect(needsYouToday({ todos: [], leads: [], threads: [], today: "2026-11-11", now: NOW })).toEqual({ items: [], more: 0, laterThisWeek: [] });
  });

  it("never loses a to-do: one cut from a busy list joins the to-do list below", () => {
    const leads = Array.from({ length: 8 }, (_, i) => ({ id: `L${i}`, kind: "contact", name: null, email: `p${i}@example.test`, created_at: "2026-11-11T17:00:00Z" }));
    const r = needsYouToday({ todos: [todo("today", "2026-11-11", false), todo("later", "2026-11-13", false)], leads, threads: [], today: "2026-11-11", now: NOW });
    expect([r.items.length, r.more]).toEqual([8, 1]);
    expect(r.items.some((i) => i.key === "todo-today")).toBe(false);
    expect(r.laterThisWeek.map((t) => t.id)).toEqual(["today", "later"]);
  });

  it("lists deals closing within 14 days, late ones first", () => {
    const deal = (id: string, ratification_date: string, days_to_close: number) => ({ id, address: `${id} Sample St (sample)`, ratification_date, days_to_close, is_test: id === "t" });
    // Checked against computeCoe: far → Dec 17, soon → Nov 20, late → Oct 31 rolled to Mon Nov 2, t → Nov 12.
    const rows = closingSoon([deal("far", "2026-11-02", 45), deal("soon", "2026-10-20", 31), deal("late", "2026-10-01", 30), deal("t", "2026-10-14", 28)], "2026-11-11");
    expect(rows.map((r) => [r.id, r.days, r.late, r.countText])).toEqual([
      ["late", -9, true, "9 days ago"],
      ["t", 1, false, "1 day"],
      ["soon", 9, false, "9 days"],
    ]);
    expect(rows[1]).toMatchObject({ href: "/deals/t", isTest: true, coeText: "Thu, Nov 12" });
    expect(closingSoon([deal("x", "2026-10-14", 28)], "2026-11-12")[0]!.countText).toBe("today");
  });

  it("keeps open houses in the next seven days, earliest first", () => {
    const ev = (k: string, start: string | null) => ({ open_house_key: k, listing_key: `FX-${k}`, start_time: start, end_time: null, address: `${k} Sample Way (sample)` });
    const rows = openHousesWithin([ev("b", "2026-11-15T21:00:00Z"), ev("a", "2026-11-12T01:00:00Z"), ev("old", "2026-11-10T21:00:00Z"), ev("far", "2026-11-25T21:00:00Z"), ev("none", null)], NOW);
    expect(rows.map((r) => r.key)).toEqual(["a", "b"]);
    expect(rows[1]!.when).toBe("Sun, Nov 15, 1:00 PM");
  });

  it("keeps an open house that is on right now", () => {
    const on = { open_house_key: "on", listing_key: "FX-on", start_time: "2026-11-11T19:00:00Z", end_time: "2026-11-11T22:00:00Z", address: null };
    const done = { ...on, open_house_key: "done", end_time: "2026-11-11T19:30:00Z" };
    expect(openHousesWithin([on, done], NOW).map((r) => [r.key, r.title])).toEqual([["on", "FX-on"]]);
  });
});
