// Changing a deal's dates after it was created (calendar plan, PR 1a; owner
// answers 2026-12-01). Pure and deterministic, like the schedule engine, so
// the console form and (in PR 1c) a date moved in Google Calendar follow the
// same rules.
//
// What's stored stays the same: deals keep ratification_date, days_to_close
// and rent_back_days; contingencies keep offset_days and due_date. A new close
// of escrow becomes a new days_to_close, so every place that works COE out
// with computeCoe() keeps working.
//
// The engine's rule holds: COE and contingency removals never land on a
// weekend or US federal holiday. A date picked on one rolls forward to the
// next business day, and the result says so. Rent-back end is a calendar date
// and isn't rolled (it isn't rolled in the engine either).
//
// Open tasks move with the dates they hang off, but only while they're still
// on the date the schedule gave them: a task someone moved by hand stays put.
// Done tasks never move.

import type { SellerType } from "@vabrato/db";
import { addDays, assertISODate, diffDays, federalHolidayName, isWeekend, rollForward } from "./holidays";
import { computeCoe, generateSchedule, type Schedule } from "./schedule";

export interface DealDatesCurrent {
  ratification_date: string;
  days_to_close: number;
  rent_back_days: number;
  seller_type: SellerType;
  contingencies: { kind: string; offset_days: number; due_date: string | null }[];
  tasks: { id: string; title: string; due_date: string; offset_days: number; done: boolean }[];
}

/** What to change. Leave a field out to keep it; rentBackEnd null ends the rent-back. */
export interface DealDatesChange {
  ratification?: string;
  coe?: string;
  contingencies?: Record<string, string>;
  rentBackEnd?: string | null;
}

export interface DateMove {
  from: string | null;
  to: string | null;
}

export interface DealDatesPlan {
  deal: { ratification_date: string; days_to_close: number; rent_back_days: number };
  contingencies: { kind: string; offset_days: number; due_date: string }[];
  taskUpdates: { id: string; due_date: string; offset_days: number }[];
  /** The rent-back task, when a rent-back is added (none existed before). */
  taskInserts: { title: string; owner: string; phase: string; offset_days: number; due_date: string }[];
  /** Open rent-back tasks to remove when the rent-back is taken off. */
  taskDeletes: string[];
  /** The schedule as it now stands, for re-queuing the seller's emails. */
  schedule: Schedule;
  /** What changed, for the audit log: key → from/to. Empty when nothing did. */
  changes: Record<string, DateMove>;
  /** Plain-English notes for the person, e.g. a date rolled off a holiday. */
  notes: string[];
}

export class DealDatesError extends Error {}

const RENT_BACK_PREFIX = "Rent-back ends";

const dayLabel = (iso: string) => federalHolidayName(iso) ?? (isWeekend(iso) ? "a weekend" : null);

function businessDay(iso: string, what: string, notes: string[]): string {
  assertISODate(iso);
  const rolled = rollForward(iso);
  if (rolled !== iso) notes.push(`${what} moved to ${rolled}: ${iso} is ${dayLabel(iso) ?? "not a business day"}.`);
  return rolled;
}

function scheduleFor(rat: string, dtc: number, rentBack: number, sellerType: SellerType, cons: { kind: string; offset_days: number }[]): Schedule {
  return generateSchedule({
    ratificationDate: rat,
    daysToClose: dtc,
    rentBackDays: rentBack,
    sellerType,
    contingencies: cons.map((c) => ({ kind: c.kind, offsetDays: c.offset_days })),
  });
}

/** Works out every row to update for one change of a deal's dates. Throws DealDatesError for a change that can't stand. */
export function planDealDates(cur: DealDatesCurrent, change: DealDatesChange): DealDatesPlan {
  const notes: string[] = [];
  const changes: Record<string, DateMove> = {};

  const oldCoe = computeCoe(cur.ratification_date, cur.days_to_close);
  const oldRentBackEnd = cur.rent_back_days > 0 ? addDays(oldCoe, cur.rent_back_days) : null;

  // Acceptance (ratification): days to close and contingency offsets count from it, so COE and
  // the removals move with it unless they're changed too.
  let rat = cur.ratification_date;
  if (change.ratification !== undefined && change.ratification !== cur.ratification_date) {
    assertISODate(change.ratification);
    rat = change.ratification;
  }

  let dtc = cur.days_to_close;
  if (change.coe !== undefined) {
    const coe = businessDay(change.coe, "Close of escrow", notes);
    dtc = diffDays(rat, coe);
    if (dtc < 1) throw new DealDatesError("Close of escrow must be after the acceptance date.");
  }
  const coe = computeCoe(rat, dtc);

  const contingencies = cur.contingencies.map((c) => {
    const picked = change.contingencies?.[c.kind];
    if (picked !== undefined) {
      const due = businessDay(picked, contingencyLabel(c.kind), notes);
      const offset = diffDays(rat, due);
      if (offset < 0) throw new DealDatesError(`${contingencyLabel(c.kind)} can't be before the acceptance date.`);
      return { kind: c.kind, offset_days: offset, due_date: due };
    }
    // Unchanged: it keeps its date, or follows a new acceptance date by its offset.
    if (rat === cur.ratification_date && c.due_date) return { kind: c.kind, offset_days: c.offset_days, due_date: c.due_date };
    return { kind: c.kind, offset_days: c.offset_days, due_date: rollForward(addDays(rat, c.offset_days)) };
  });
  for (const c of contingencies) {
    if (c.due_date > coe) notes.push(`${contingencyLabel(c.kind)} (${c.due_date}) is after close of escrow (${coe}).`);
  }

  let rentBack = cur.rent_back_days;
  if (change.rentBackEnd !== undefined) {
    if (change.rentBackEnd === null) rentBack = 0;
    else {
      assertISODate(change.rentBackEnd);
      rentBack = diffDays(coe, change.rentBackEnd);
      if (rentBack < 1) throw new DealDatesError("The rent-back must end after close of escrow.");
    }
  }
  const rentBackEnd = rentBack > 0 ? addDays(coe, rentBack) : null;

  // Tasks: compare the schedule before and after, by title.
  const before = scheduleFor(cur.ratification_date, cur.days_to_close, cur.rent_back_days, cur.seller_type, cur.contingencies);
  const after = scheduleFor(rat, dtc, rentBack, cur.seller_type, contingencies);
  const oldByTitle = new Map(before.tasks.map((t) => [t.title, t]));
  const newByTitle = new Map(after.tasks.map((t) => [t.title, t]));
  const taskUpdates: DealDatesPlan["taskUpdates"] = [];
  const taskDeletes: string[] = [];
  for (const t of cur.tasks) {
    if (t.done) continue;
    const was = oldByTitle.get(t.title);
    const now = newByTitle.get(t.title);
    if (!now) {
      if (t.title.startsWith(RENT_BACK_PREFIX) && rentBack === 0) taskDeletes.push(t.id);
      continue;
    }
    // Moved by hand (or not from this engine): leave it where it is.
    if (!was || t.due_date !== was.dueDate) continue;
    if (now.dueDate !== t.due_date || now.offsetDays !== t.offset_days) taskUpdates.push({ id: t.id, due_date: now.dueDate, offset_days: now.offsetDays });
  }
  const haveTitles = new Set(cur.tasks.map((t) => t.title));
  const taskInserts = after.tasks
    .filter((t) => t.title.startsWith(RENT_BACK_PREFIX) && !haveTitles.has(t.title))
    .map((t) => ({ title: t.title, owner: t.owner, phase: t.phase, offset_days: t.offsetDays, due_date: t.dueDate }));

  const move = (key: string, from: string | null, to: string | null) => {
    if (from !== to) changes[key] = { from, to };
  };
  move("acceptance", cur.ratification_date, rat);
  move("coe", oldCoe, coe);
  for (const c of contingencies) move(`cr:${c.kind}`, cur.contingencies.find((x) => x.kind === c.kind)?.due_date ?? null, c.due_date);
  move("rent_back_end", oldRentBackEnd, rentBackEnd);

  return {
    deal: { ratification_date: rat, days_to_close: dtc, rent_back_days: rentBack },
    contingencies,
    taskUpdates,
    taskInserts,
    taskDeletes,
    schedule: after,
    changes,
    notes,
  };
}

/** A task's new due date: a business day (rolled forward), with a note when it rolled. */
export function planTaskDueDate(ratificationDate: string, picked: string): { due_date: string; offset_days: number; note: string | null } {
  const notes: string[] = [];
  const due = businessDay(picked, "The task", notes);
  return { due_date: due, offset_days: diffDays(ratificationDate, due), note: notes[0] ?? null };
}

function contingencyLabel(kind: string): string {
  const s = kind.replace(/_/g, " ");
  return `${s.charAt(0).toUpperCase()}${s.slice(1)} removal`;
}
