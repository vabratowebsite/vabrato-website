import { describe, expect, it } from "vitest";
import { DealDatesError, planDealDates, planTaskDueDate, type DealDatesCurrent } from "./deal-dates";
import { isBusinessDay } from "./holidays";
import { computeCoe, DEFAULT_CONTINGENCIES, generateSchedule } from "./schedule";

// A fictional deal: accepted Mon Mar 2, 2026, 30 days to close (COE Wed Apr 1).
function deal(over: Partial<{ rentBack: number }> = {}): DealDatesCurrent {
  const rentBack = over.rentBack ?? 0;
  const s = generateSchedule({ ratificationDate: "2026-03-02", daysToClose: 30, rentBackDays: rentBack });
  return {
    ratification_date: "2026-03-02",
    days_to_close: 30,
    rent_back_days: rentBack,
    seller_type: "normal",
    contingencies: DEFAULT_CONTINGENCIES.map((c) => ({
      kind: c.kind,
      offset_days: c.offsetDays,
      due_date: s.timeline.contingencyRemovals.find((r) => r.kind === c.kind)!.dueDate,
    })),
    tasks: s.tasks.map((t, i) => ({ id: `t${i}`, title: t.title, due_date: t.dueDate, offset_days: t.offsetDays, done: false })),
  };
}

const coeOf = (p: { deal: { ratification_date: string; days_to_close: number } }) => computeCoe(p.deal.ratification_date, p.deal.days_to_close);

describe("planDealDates", () => {
  it("changes nothing when nothing changes", () => {
    const p = planDealDates(deal(), {});
    expect(p.changes).toEqual({});
    expect(p.taskUpdates).toEqual([]);
    expect(p.taskInserts).toEqual([]);
    expect(p.taskDeletes).toEqual([]);
  });

  it("stores a new close of escrow as days to close and moves closing-week tasks", () => {
    const cur = deal();
    const p = planDealDates(cur, { coe: "2026-04-08" });
    expect(p.deal.days_to_close).toBe(37);
    expect(coeOf(p)).toBe("2026-04-08");
    expect(p.changes.coe).toEqual({ from: "2026-04-01", to: "2026-04-08" });
    // Tasks anchored to acceptance stay; tasks anchored to COE move a week.
    const moved = new Map(p.taskUpdates.map((u) => [u.id, u]));
    for (const t of cur.tasks) {
      const u = moved.get(t.id);
      if (t.offset_days < 20) expect(u).toBeUndefined();
      if (u) expect(isBusinessDay(u.due_date)).toBe(true);
    }
    expect(p.taskUpdates.length).toBeGreaterThan(0);
    // The seller's emails follow the new COE.
    expect(p.schedule.timeline.coe).toBe("2026-04-08");
  });

  it("rolls a close of escrow picked on a holiday to the next business day, and says so", () => {
    const p = planDealDates(deal(), { coe: "2026-05-25" }); // Memorial Day
    expect(coeOf(p)).toBe("2026-05-26");
    expect(p.notes.join(" ")).toMatch(/Close of escrow moved to 2026-05-26: 2026-05-25 is Memorial Day/);
  });

  it("refuses a close of escrow on or before acceptance", () => {
    expect(() => planDealDates(deal(), { coe: "2026-03-02" })).toThrow(DealDatesError);
    expect(() => planDealDates(deal(), { coe: "2026-02-20" })).toThrow(DealDatesError);
  });

  it("moves one contingency removal and its task, and nothing else", () => {
    const cur = deal();
    const p = planDealDates(cur, { contingencies: { appraisal: "2026-03-16" } });
    const appraisal = p.contingencies.find((c) => c.kind === "appraisal")!;
    expect(appraisal).toEqual({ kind: "appraisal", offset_days: 14, due_date: "2026-03-16" });
    expect(p.contingencies.find((c) => c.kind === "insurance")).toEqual({ ...cur.contingencies[0] });
    const task = cur.tasks.find((t) => t.title === "Appraisal contingency removal")!;
    expect(p.taskUpdates).toEqual([{ id: task.id, due_date: "2026-03-16", offset_days: 14 }]);
    expect(Object.keys(p.changes)).toEqual(["cr:appraisal"]);
  });

  it("rolls a contingency removal off a weekend", () => {
    const p = planDealDates(deal(), { contingencies: { financing: "2026-03-14" } }); // Saturday
    expect(p.contingencies.find((c) => c.kind === "financing")!.due_date).toBe("2026-03-16");
    expect(p.notes[0]).toMatch(/Financing removal moved to 2026-03-16: 2026-03-14 is a weekend/);
  });

  it("leaves done tasks and tasks someone moved by hand where they are", () => {
    const cur = deal();
    const closing = cur.tasks.filter((t) => t.offset_days >= 25);
    closing[0]!.done = true;
    closing[1]!.due_date = "2026-03-20"; // moved by hand
    const p = planDealDates(cur, { coe: "2026-04-15" });
    const ids = new Set(p.taskUpdates.map((u) => u.id));
    expect(ids.has(closing[0]!.id)).toBe(false);
    expect(ids.has(closing[1]!.id)).toBe(false);
    expect(ids.has(closing[2]!.id)).toBe(true);
  });

  it("moves everything with a new acceptance date, keeping days to close and offsets", () => {
    const p = planDealDates(deal(), { ratification: "2026-03-09" });
    expect(p.deal).toMatchObject({ ratification_date: "2026-03-09", days_to_close: 30 });
    expect(coeOf(p)).toBe("2026-04-08");
    expect(p.contingencies.find((c) => c.kind === "insurance")).toMatchObject({ offset_days: 7, due_date: "2026-03-16" });
    expect(p.changes.acceptance).toEqual({ from: "2026-03-02", to: "2026-03-09" });
  });

  it("adds the rent-back task when a rent-back is added, and removes it when taken off", () => {
    const added = planDealDates(deal(), { rentBackEnd: "2026-04-11" });
    expect(added.deal.rent_back_days).toBe(10);
    expect(added.taskInserts).toHaveLength(1);
    expect(added.taskInserts[0]).toMatchObject({ owner: "Local Help", phase: "after_coe", due_date: "2026-04-13" });
    expect(added.changes.rent_back_end).toEqual({ from: null, to: "2026-04-11" });

    const cur = deal({ rentBack: 10 });
    const removed = planDealDates(cur, { rentBackEnd: null });
    expect(removed.deal.rent_back_days).toBe(0);
    expect(removed.taskDeletes).toEqual([cur.tasks.find((t) => t.title.startsWith("Rent-back ends"))!.id]);
  });

  it("keeps the rent-back length when COE moves, so its end moves too", () => {
    const p = planDealDates(deal({ rentBack: 10 }), { coe: "2026-04-08" });
    expect(p.deal.rent_back_days).toBe(10);
    expect(p.changes.rent_back_end).toEqual({ from: "2026-04-11", to: "2026-04-18" });
  });

  it("refuses a rent-back that ends on or before close of escrow", () => {
    expect(() => planDealDates(deal(), { rentBackEnd: "2026-04-01" })).toThrow(DealDatesError);
  });

  it("notes a removal that now falls after close of escrow", () => {
    const p = planDealDates(deal(), { coe: "2026-03-06" });
    expect(p.notes.some((n) => n.includes("after close of escrow"))).toBe(true);
  });

  it("refuses dates that aren't dates", () => {
    expect(() => planDealDates(deal(), { coe: "next week" })).toThrow();
  });
});

describe("planTaskDueDate", () => {
  it("keeps a business day and works out its offset from acceptance", () => {
    expect(planTaskDueDate("2026-03-02", "2026-03-10")).toEqual({ due_date: "2026-03-10", offset_days: 8, note: null });
  });
  it("rolls a weekend forward with a note", () => {
    const r = planTaskDueDate("2026-03-02", "2026-03-07");
    expect(r.due_date).toBe("2026-03-09");
    expect(r.note).toMatch(/weekend/);
  });
});
