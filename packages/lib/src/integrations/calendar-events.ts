import { createHash } from "node:crypto";
import { pacificToUtc } from "../ics";
import { addDays } from "../holidays";
import { computeCoe, contingencyTitle } from "../schedule";
import { CalendarGoneError, DONE_COLOR_ID, GoogleReconnectError, type CalendarApi, type GoogleEventBody, type GoogleEventRead } from "./google";

// What the console puts on the team Google Calendar (Integrations PR 1; one
// team calendar since 0045, owner answers 2026-11-16/17): approved
// appointments, and deals' key dates (contingency removals, close of escrow,
// rent-back end), each titled with who it's for. Pure builders plus the sync
// that compares them with what we put there before. Events have no attendees
// and carry a key so we only ever touch our own. Nothing about money, wiring
// or the seller goes in.

const PACIFIC = "America/Los_Angeles";
const FOOTER = "Added by the Vabrato console.";

export interface EventSpec {
  sourceKey: string;
  body: GoogleEventBody;
}

export interface AppointmentInput {
  id: string;
  fields: { title: string; date: string; start: string; minutes: number; location: string; with: string; notes?: string };
  consoleUrl: string;
  /** Whose appointment it is (the staff member), shown in the title on the team calendar. */
  who?: string | null;
}

const SEP = " · ";
const withWho = (title: string, who: string | null | undefined) => (who?.trim() ? `${title}${SEP}${clip(who.trim(), 60)}` : title);

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const NOTES_MAX = 1000;
const CONSOLE_LINE = "Open in the console: ";

/** One approved appointment as a timed event, California time. Notes come first in the description. */
export function appointmentEvent(a: AppointmentInput): EventSpec | null {
  const f = a.fields;
  if (!DATE.test(f.date) || !/^\d{2}:\d{2}$/.test(f.start) || !(f.minutes >= 5 && f.minutes <= 600)) return null;
  const start = pacificToUtc(f.date, f.start);
  const end = new Date(start.getTime() + f.minutes * 60_000);
  const notes = clip((f.notes ?? "").trim(), NOTES_MAX);
  const standard = [f.with.trim() ? `With ${clip(f.with.trim(), 120)}.` : "", `${CONSOLE_LINE}${a.consoleUrl}/appointments/${a.id}`, FOOTER].filter(Boolean);
  const lines = notes ? [notes, "", ...standard] : standard;
  return {
    sourceKey: `appt:${a.id}`,
    body: {
      summary: clip(withWho(f.title.trim() || "Appointment", a.who), 200),
      description: lines.join("\n"),
      ...(f.location.trim() ? { location: clip(f.location.trim(), 300) } : {}),
      start: { dateTime: start.toISOString(), timeZone: PACIFIC },
      end: { dateTime: end.toISOString(), timeZone: PACIFIC },
      visibility: "default",
      transparency: "opaque",
      reminders: { useDefault: true },
      extendedProperties: { private: { vabratoKey: `appt:${a.id}` } },
    },
  };
}

export interface DealInput {
  id: string;
  address: string;
  status: "active" | "closed" | "cancelled";
  ratification_date: string;
  days_to_close: number;
  rent_back_days: number;
  /** The deal's agent, shown in the titles on the team calendar. */
  who?: string | null;
}

function allDay(sourceKey: string, title: string, date: string, url: string): EventSpec {
  return {
    sourceKey,
    body: {
      summary: clip(title, 200),
      description: `Open the deal in the console: ${url}\n${FOOTER}`,
      start: { date },
      end: { date: addDays(date, 1) },
      visibility: "default",
      transparency: "transparent",
      reminders: { useDefault: true },
      extendedProperties: { private: { vabratoKey: sourceKey } },
    },
  };
}

/**
 * A deal's key dates as all-day events: each contingency removal (its stored
 * due date), close of escrow and the end of a rent-back. A cancelled deal has
 * none, so a sync removes them; a closed deal keeps its past dates.
 */
export function keyDateEvents(d: DealInput, contingencies: { kind: string; due_date: string | null }[], consoleUrl: string, o: { acceptance?: boolean } = {}): EventSpec[] {
  if (d.status === "cancelled" || !DATE.test(d.ratification_date) || !(d.days_to_close >= 1)) return [];
  const url = `${consoleUrl}/deals/${d.id}`;
  const place = clip(d.address.trim(), 120);
  const out: EventSpec[] = [];
  // A deal's own calendar also shows the acceptance date (per-deal calendars, 2026-12-01).
  if (o.acceptance) out.push(allDay(`deal:${d.id}:accept`, withWho(`Acceptance · ${place}`, d.who), d.ratification_date, url));
  for (const c of contingencies) {
    if (!c.due_date || !DATE.test(c.due_date) || !/^[a-z_]{1,40}$/.test(c.kind)) continue;
    out.push(allDay(`deal:${d.id}:cr:${c.kind}`, withWho(`${contingencyTitle(c.kind)} · ${place}`, d.who), c.due_date, url));
  }
  const coe = computeCoe(d.ratification_date, d.days_to_close);
  out.push(allDay(`deal:${d.id}:coe`, withWho(`Close of escrow · ${place}`, d.who), coe, url));
  if (d.rent_back_days > 0) out.push(allDay(`deal:${d.id}:rentback`, withWho(`Rent-back ends · ${place}`, d.who), addDays(coe, d.rent_back_days), url));
  return out;
}

export interface TaskInput {
  id: string;
  /** The checklist name. */
  title: string;
  /** The task's own name, renamed in the console or in Google (0051); null shows the checklist name. */
  display_title?: string | null;
  owner: string;
  due_date: string;
  done: boolean;
}

/** The name a task shows: its own name if it was renamed, else the checklist name. */
export const taskName = (t: { title: string; display_title?: string | null }) => t.display_title?.trim() || t.title.trim();

/**
 * One task on its deal's calendar (per-deal calendars, owner answers
 * 2026-12-01): all day on its due date, titled with who does it. A done task
 * is Graphite (dark grey); an open one has the calendar's own color.
 */
export function taskEvent(t: TaskInput, d: { id: string; address: string }, consoleUrl: string): EventSpec | null {
  const name = taskName(t);
  if (!DATE.test(t.due_date) || !name) return null;
  const key = `task:${t.id}`;
  const owner = t.owner.trim();
  return {
    sourceKey: key,
    body: {
      summary: clip(owner ? `${name}${SEP}${owner}` : name, 200),
      description: `${t.done ? "Done. " : ""}A task on ${clip(d.address.trim(), 120)}.\nOpen the deal in the console: ${consoleUrl}/deals/${d.id}\n${FOOTER}`,
      start: { date: t.due_date },
      end: { date: addDays(t.due_date, 1) },
      visibility: "default",
      transparency: "transparent",
      reminders: { useDefault: true },
      extendedProperties: { private: { vabratoKey: key } },
      colorId: t.done ? DONE_COLOR_ID : null,
    },
  };
}

/** A stable hash of what we send, to know when an event needs updating. */
export function eventHash(body: GoogleEventBody): string {
  const sort = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(sort) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sort(x)])) : v;
  return createHash("sha256").update(JSON.stringify(sort(body))).digest("hex");
}

export interface StoredEvent {
  source_key: string;
  google_event_id: string;
  content_hash: string;
}

export interface SyncPlan {
  create: EventSpec[];
  update: { spec: EventSpec; eventId: string }[];
  remove: { sourceKey: string; eventId: string }[];
}

/** What to create, update and remove to make the calendar match `desired`. */
export function planSync(desired: EventSpec[], stored: StoredEvent[]): SyncPlan {
  const have = new Map(stored.map((s) => [s.source_key, s]));
  const want = new Map(desired.map((d) => [d.sourceKey, d]));
  const plan: SyncPlan = { create: [], update: [], remove: [] };
  for (const [key, spec] of want) {
    const s = have.get(key);
    if (!s) plan.create.push(spec);
    else if (s.content_hash !== eventHash(spec.body)) plan.update.push({ spec, eventId: s.google_event_id });
  }
  for (const [key, s] of have) if (!want.has(key)) plan.remove.push({ sourceKey: key, eventId: s.google_event_id });
  return plan;
}

export const MAX_CHANGES_PER_SYNC = 200;

export interface SyncOutcome {
  /** Rows to upsert into team_calendar_events. */
  saved: StoredEvent[];
  /** Source keys whose rows to delete. */
  removed: string[];
  failed: number;
  /** More changes were waiting than one sync makes. */
  capped: boolean;
  /** Google refused the token: stop and ask the person to reconnect. */
  reconnect: boolean;
  /** The calendar itself is gone (deleted in Google): stop; the caller makes a new one. */
  calendarGone: boolean;
}

/**
 * Applies a plan through the Calendar API, removals first, at most
 * MAX_CHANGES_PER_SYNC changes. An event someone deleted in Google is made
 * again on update. A refused token, or a calendar that's gone, stops the run.
 */
export async function runSync(plan: SyncPlan, api: CalendarApi, max = MAX_CHANGES_PER_SYNC): Promise<SyncOutcome> {
  const out: SyncOutcome = { saved: [], removed: [], failed: 0, capped: false, reconnect: false, calendarGone: false };
  const steps: (() => Promise<void>)[] = [
    ...plan.remove.map((r) => async () => {
      await api.remove(r.eventId);
      out.removed.push(r.sourceKey);
    }),
    ...plan.update.map((u) => async () => {
      const hash = eventHash(u.spec.body);
      const res = await api.update(u.eventId, u.spec.body);
      const id = res === "gone" ? await api.create(u.spec.body) : u.eventId;
      out.saved.push({ source_key: u.spec.sourceKey, google_event_id: id, content_hash: hash });
    }),
    ...plan.create.map((c) => async () => {
      const id = await api.create(c.body);
      out.saved.push({ source_key: c.sourceKey, google_event_id: id, content_hash: eventHash(c.body) });
    }),
  ];
  out.capped = steps.length > max;
  for (const step of steps.slice(0, max)) {
    try {
      await step();
    } catch (e) {
      if (e instanceof GoogleReconnectError) {
        out.reconnect = true;
        break;
      }
      if (e instanceof CalendarGoneError) {
        out.calendarGone = true;
        break;
      }
      out.failed++;
    }
  }
  return out;
}

// Reading Google's changes back (per-deal calendars PR 1c) --------------------------------------------

export interface InboundEvent {
  /** Deleted in Google. */
  deleted: boolean;
  /** The day it's on, California time. */
  date: string | null;
  /** Its start time (HH:MM, California time) for a timed event; null for all day. */
  time: string | null;
  /** Its length in minutes for a timed event. */
  minutes: number | null;
  /** Colored Graphite (dark grey) in Google: a task marked Done. */
  done: boolean;
}

const pacificParts = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: PACIFIC, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};

/** What an event in Google now says, in the terms the console stores. */
export function readGoogleEvent(e: GoogleEventRead): InboundEvent {
  if (e.status === "cancelled") return { deleted: true, date: null, time: null, minutes: null, done: false };
  const done = e.colorId === DONE_COLOR_ID;
  if (e.start?.date && DATE.test(e.start.date)) return { deleted: false, date: e.start.date, time: null, minutes: null, done };
  if (e.start?.dateTime) {
    const start = pacificParts(e.start.dateTime);
    const ms = e.end?.dateTime ? Date.parse(e.end.dateTime) - Date.parse(e.start.dateTime) : NaN;
    return { deleted: false, date: start?.date ?? null, time: start?.time ?? null, minutes: Number.isFinite(ms) && ms > 0 ? Math.round(ms / 60_000) : null, done };
  }
  return { deleted: false, date: null, time: null, minutes: null, done };
}

const sameMoment = (a?: { date?: string; dateTime?: string }, b?: { date?: string } | { dateTime: string }) => {
  if (!a || !b) return false;
  if ("date" in b && b.date) return a.date === b.date;
  if ("dateTime" in b) return Boolean(a.dateTime) && Date.parse(a.dateTime!) === Date.parse(b.dateTime);
  return false;
};

/**
 * Whether an event in Google still says what the console would write: same
 * title, place, description, start and end, same color. Our own writes always
 * match, so they never count as changes (no echo); anything else is put back.
 */
export function matchesSpec(e: GoogleEventRead, body: GoogleEventBody): boolean {
  return (
    (e.summary ?? "") === body.summary &&
    (e.location ?? "") === (body.location ?? "") &&
    (e.description ?? "") === (body.description ?? "") &&
    sameMoment(e.start, body.start) &&
    sameMoment(e.end, body.end) &&
    (e.colorId ?? null) === (body.colorId ?? null)
  );
}

// Names, places and notes changed in Google (0051) ----------------------------------------------------

/**
 * The name typed in Google, without the " · Owner" or " · Who" the console
 * adds. Null when it's empty.
 */
export function titleFromSummary(summary: string | undefined, suffix: string | null | undefined): string | null {
  let s = (summary ?? "").replace(/\s+/g, " ").trim();
  const tail = suffix?.trim() ? `${SEP}${clip(suffix.trim(), 60)}` : null;
  if (tail && s.endsWith(tail)) s = s.slice(0, -tail.length).trim();
  else if (tail && s === tail.trim()) s = "";
  return s || null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

/** A description as plain text: Google Calendar's editor saves HTML (line breaks, links, bold). */
export function plainText(s: string | undefined): string {
  if (!s) return "";
  if (!/<[a-z/][^>]*>|&[a-z#0-9]+;/i.test(s)) return s.replace(/\r\n?/g, "\n");
  return s
    .replace(/\r\n?/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|ul|ol|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&([a-z]+|#39);/gi, (m, k: string) => ENTITIES[k.toLowerCase()] ?? m)
    .replace(/&#(\d{1,6});/g, (_m, n: string) => String.fromCodePoint(Number(n)))
    .replace(/[ \t]+\n/g, "\n");
}

/**
 * The notes in an appointment's description: everything but the lines the
 * console adds (who it's with, the console link, the footer), so editing the
 * notes in Google keeps working whether or not those lines were kept.
 */
export function notesFromDescription(description: string | undefined): string {
  const lines = plainText(description).split("\n");
  const link = lines.findIndex((l) => l.trim().startsWith(CONSOLE_LINE.trim()));
  const kept = lines.filter((l, i) => {
    const t = l.trim();
    if (t === FOOTER || t.startsWith(CONSOLE_LINE.trim())) return false;
    // "With …." is ours only when it sits right above the console link.
    if (link > 0 && i === link - 1 && /^With .+\.$/.test(t)) return false;
    return true;
  });
  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, NOTES_MAX);
}
