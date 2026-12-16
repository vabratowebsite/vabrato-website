// Pure helpers for the Today page (mockup 07), kept out of the page so they
// can be unit-tested.

import { computeCoe, diffDays, fmtShort } from "@vabrato/lib";
import type { TodoView } from "./todos";

export const PT = "America/Los_Angeles";

export function fmtWhen(iso: string | null, now: Date = new Date()): string {
  if (!iso) return "never";
  const d = new Date(iso);
  const sameDay = d.toLocaleDateString("en-CA", { timeZone: PT }) === now.toLocaleDateString("en-CA", { timeZone: PT });
  const time = d.toLocaleTimeString("en-US", { timeZone: PT, hour: "numeric", minute: "2-digit" });
  return sameDay ? time : `${d.toLocaleDateString("en-US", { timeZone: PT, month: "short", day: "numeric" })}, ${time}`;
}

export interface SyncRun {
  kind: "incremental" | "reconcile" | "purge";
  status: "running" | "succeeded" | "failed";
  finished_at: string | null;
  counts: Record<string, number> | null;
}

export interface SyncHealth {
  last_success_at: string | null;
  last_failure_at: string | null;
  last_status: "running" | "succeeded" | "failed" | null;
  stale: boolean;
}

/** One line per MLS feed fact on the Today page. `tone` drives the colour; the text says it too. */
export function feedRows(health: SyncHealth | null, runs: SyncRun[], now: Date = new Date()) {
  const inc = runs.find((r) => r.kind === "incremental" && r.status !== "running");
  const rec = runs.find((r) => r.kind === "reconcile" && r.status !== "running");
  const n = (r: SyncRun | undefined, k: string) => Number(r?.counts?.[k] ?? 0);
  const state = !health?.last_success_at ? "No successful sync yet" : health.stale ? "Stale (over 30 min)" : "OK";
  return [
    { label: "Sync health", value: state, tone: !health?.last_success_at || health.stale ? ("red" as const) : ("green" as const) },
    {
      label: "Last incremental sync",
      value: inc ? `${fmtWhen(inc.finished_at, now)} · ${inc.status === "succeeded" ? "OK" : "Failed"}` : "None yet",
      tone: inc?.status === "failed" ? ("red" as const) : ("ink" as const),
    },
    { label: "Changed in last run", value: inc ? `${n(inc, "upserted")} listings · ${n(inc, "media")} photos` : "—", tone: "ink" as const },
    {
      label: "Nightly reconcile",
      value: rec ? `${fmtWhen(rec.finished_at, now)} · ${rec.status === "succeeded" ? `${n(rec, "removed")} removed` : "Failed"}` : "None yet",
      tone: rec?.status === "failed" ? ("red" as const) : ("ink" as const),
    },
  ];
}

const KIND_LABEL: Record<string, string> = {
  contact: "Contact",
  valuation: "Valuation",
  tour: "Tour request",
  transform: "Transform",
  newsletter: "Newsletter",
  open_house_signin: "Open-house sign-in",
};

export const leadKindLabel = (kind: string) => KIND_LABEL[kind] ?? kind;

/** "J. Lee" style short name for lists; falls back to the email's local part. */
export function shortName(name: string | null, email: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}. ${parts[parts.length - 1]}`;
  if (parts.length === 1) return parts[0]!;
  return email.split("@")[0] ?? email;
}

// ---- Redesign stage 4: what needs you today -------------------------------

/** A member thread with messages from the member that nobody has read yet. */
export interface Thread {
  memberId: string;
  name: string;
  role: string;
  count: number;
  /** The oldest unread message: how long they have waited. */
  since: string;
}

/** Unread messages the member sent (a staff reply never counts), one entry per member, longest waiting first. */
export function waitingThreads(
  rows: { member_id: string; sender_id: string | null; created_at: string }[],
  people: Map<string, { name: string; role: string }>,
): Thread[] {
  const by = new Map<string, Thread>();
  for (const m of rows) {
    if (m.sender_id !== m.member_id) continue;
    const t = by.get(m.member_id);
    if (t) {
      t.count += 1;
      if (m.created_at < t.since) t.since = m.created_at;
    } else {
      const who = people.get(m.member_id);
      by.set(m.member_id, { memberId: m.member_id, name: who?.name || "A member", role: who?.role ?? "member", count: 1, since: m.created_at });
    }
  }
  return [...by.values()].sort((a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : 0));
}

export interface NeedsItem {
  key: string;
  label: string;
  tone: "red" | "gold" | "navy";
  title: string;
  detail: string;
  href: string;
}

const byCreated = <T extends { created_at: string }>(a: T, b: T) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0);

/**
 * One list, most urgent first: to-dos past due, new leads, members waiting on
 * a reply, to-dos due today. The rest of the week's to-dos come back as
 * laterThisWeek, in the order given, after any urgent to-do the list had no
 * room for.
 */
export function needsYouToday(
  input: {
    todos: TodoView[];
    leads: { id: string; kind: string; name: string | null; email: string; created_at: string }[];
    threads: Thread[];
    today: string;
    now?: Date;
  },
  max = 8,
): { items: NeedsItem[]; more: number; laterThisWeek: TodoView[] } {
  const { todos, leads, threads, today, now = new Date() } = input;
  const overdue = todos.filter((t) => t.overdue);
  const dueToday = todos.filter((t) => !t.overdue && t.due_date === today);
  const later = todos.filter((t) => !t.overdue && t.due_date !== today);
  const todoItem = (t: TodoView, late: boolean): NeedsItem => ({
    key: `todo-${t.id}`,
    label: late ? "Overdue" : "Due today",
    tone: late ? "red" : "gold",
    title: t.title,
    detail: [late && t.dueText ? `Was due ${t.dueText}` : null, t.where?.label ?? null].filter(Boolean).join(" · ") || (late ? "Past due" : "Due today"),
    href: t.where?.href ?? "/",
  });
  const all: NeedsItem[] = [
    ...overdue.map((t) => todoItem(t, true)),
    ...[...leads].sort(byCreated).map((l) => ({
      key: `lead-${l.id}`,
      label: "New lead",
      tone: "navy" as const,
      title: `${leadKindLabel(l.kind)} from ${shortName(l.name, l.email)}`,
      detail: `Received ${fmtWhen(l.created_at, now)}`,
      href: `/leads/${l.id}`,
    })),
    ...threads.map((t) => ({
      key: `thread-${t.memberId}`,
      label: "Waiting on you",
      tone: "gold" as const,
      title: `${t.name} is waiting on a reply`,
      detail: `${t.count} unread since ${fmtWhen(t.since, now)}`,
      href: `/messages/${t.memberId}`,
    })),
    ...dueToday.map((t) => todoItem(t, false)),
  ];
  const items = all.slice(0, max);
  // A to-do cut from a busy list is not lost: it joins the list below, first (it is the more urgent).
  const shown = new Set(items.map((i) => i.key));
  const cut = [...overdue, ...dueToday].filter((t) => !shown.has(`todo-${t.id}`));
  return { items, more: Math.max(0, all.length - max), laterThisWeek: [...cut, ...later] };
}

export interface ClosingRow {
  id: string;
  href: string;
  address: string;
  isTest: boolean;
  coeText: string;
  days: number;
  late: boolean;
  /** "today", "1 day", "9 days", "1 day ago", "9 days ago". */
  countText: string;
}

const dayCount = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** Active deals whose close of escrow is within `within` days, and those already past it (late) first. */
export function closingSoon(
  deals: { id: string; address: string; ratification_date: string; days_to_close: number; is_test: boolean }[],
  today: string,
  within = 14,
): ClosingRow[] {
  return deals
    .map((d) => {
      const coe = computeCoe(d.ratification_date, d.days_to_close);
      const days = diffDays(today, coe);
      return {
        id: d.id,
        href: `/deals/${d.id}`,
        address: d.address,
        isTest: d.is_test,
        coeText: fmtShort(coe),
        days,
        late: days < 0,
        countText: days === 0 ? "today" : days < 0 ? `${dayCount(-days)} ago` : dayCount(days),
      };
    })
    .filter((r) => r.days <= within)
    .sort((a, b) => a.days - b.days);
}

/** Our open houses on now or starting within `days` days, earliest first; times in Pacific. */
export function openHousesWithin(
  events: { open_house_key: string; listing_key: string; start_time: string | null; end_time: string | null; address: string | null }[],
  now: Date,
  days = 7,
): { key: string; title: string; when: string }[] {
  const end = now.getTime() + days * 86_400_000;
  return events
    .filter((e) => e.start_time && Date.parse(e.end_time ?? e.start_time) >= now.getTime() && Date.parse(e.start_time) < end)
    .sort((a, b) => Date.parse(a.start_time!) - Date.parse(b.start_time!))
    .map((e) => ({
      key: e.open_house_key,
      title: e.address || e.listing_key,
      when: new Date(e.start_time!).toLocaleString("en-US", { timeZone: PT, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    }));
}
