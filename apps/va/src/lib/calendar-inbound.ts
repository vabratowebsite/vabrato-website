import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { createServiceSupabase, planTaskDueDate, type DealDatesChange } from "@vabrato/lib";
import {
  CalendarGoneError,
  GoogleReconnectError,
  SyncTokenGoneError,
  appointmentEvent,
  listEventChanges,
  matchesSpec,
  notesFromDescription,
  readGoogleEvent,
  stopChannel,
  taskEvent,
  titleFromSummary,
  watchEvents,
  type EventSpec,
  type GoogleEventRead,
  type GoogleSetup,
} from "@vabrato/lib/integrations";
import { APPT_LIMITS, type AppointmentFields } from "@/lib/appointment-kinds";
import { applyDealDates } from "@/lib/deal-dates-apply";
import { desiredDealCalendars } from "@/lib/deal-calendars";
import { ACCESS_DETAILS } from "@/lib/drafts";

// Changes made in Google Calendar come back (per-deal calendars PR 1c; owner
// answers 2026-12-01; renames, places and notes since 0051, 2026-12-07). Each
// sync first reads what changed on every deal's calendar, and on the
// "Vabrato" calendar, since its sync token and applies it with the console's
// own rules:
//   * a task moved: its due date (a business day); Graphite (dark grey) in
//     Google: Done, and back again; renamed: its own name (the checklist name
//     stays, for the schedule);
//   * a contract date moved (COE, a contingency removal, rent-back end):
//     applied immediately, with tasks and the seller's emails following,
//     audited and the deal's agent told;
//   * an appointment moved, renamed, its place or notes changed: kept; its
//     owner told. Lockbox and door codes aren't copied in;
//   * the acceptance date, key dates' names, or any event deleted in Google:
//     put back.
// Then the normal sync writes the calendars, which also corrects anything
// that rolled (a weekend COE moves to Monday in Google too). Our own writes
// come back in the change feed but always match what the console says, so
// they change nothing. Server only (service role).

const RESET_HASH = "0".repeat(64);
const CHANNEL_RENEW_MS = 24 * 3600_000;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const KEY = /^(task|appt):([0-9a-f-]{36})$|^deal:([0-9a-f-]{36}):(accept|coe|rentback|cr:([a-z_]{1,40}))$/;

export interface PullOutcome {
  applied: number;
  restored: number;
  failed: number;
}

type Service = ReturnType<typeof createServiceSupabase>;
type Read = ReturnType<typeof readGoogleEvent>;

async function audit(service: Service, dealId: string, action: string, detail: Record<string, unknown>) {
  await service.from("staff_audit").insert({ actor_id: null, action, ref_table: "deals", ref_id: dealId, detail: { source: "google", ...detail } as never });
}

async function bell(service: Service, recipient: string | null, kind: string, title: string, refTable: string, refId: string) {
  if (!recipient) return;
  await service.from("staff_notifications").insert({ recipient_id: recipient, kind, title: title.slice(0, 200), ref_table: refTable, ref_id: refId });
}

const nameOf = (p: unknown) => (p as { full_name: string | null } | null)?.full_name?.trim() || null;

/** A task moved, recolored or renamed in Google. */
async function applyTask(service: Service, dealId: string, taskId: string, ev: GoogleEventRead, e: Read, consoleUrl: string): Promise<boolean> {
  const [{ data: task }, { data: deal }] = await Promise.all([
    service.from("tasks").select("id, title, display_title, owner, due_date, done").eq("id", taskId).eq("deal_id", dealId).maybeSingle(),
    service.from("deals").select("address, ratification_date, status").eq("id", dealId).maybeSingle(),
  ]);
  if (!task || !deal || deal.status === "cancelled") return false;
  let changed = false;
  if (e.date && e.date !== task.due_date && !task.done) {
    const next = planTaskDueDate(deal.ratification_date, e.date);
    if (next.due_date !== task.due_date) {
      await service.from("tasks").update({ due_date: next.due_date, offset_days: next.offset_days }).eq("id", taskId);
      await audit(service, dealId, "task_date_moved", { task: taskId, title: task.title.slice(0, 120), from: task.due_date, to: next.due_date });
      changed = true;
    }
  }
  if (e.done !== task.done) {
    await service.from("tasks").update({ done: e.done, done_at: e.done ? new Date().toISOString() : null }).eq("id", taskId);
    await audit(service, dealId, "task_done_changed", { task: taskId, title: task.title.slice(0, 120), done: e.done });
    changed = true;
  }
  // Renamed: only when the title isn't what the console writes (our own writes come back too).
  const spec = taskEvent(task, { id: dealId, address: deal.address }, consoleUrl);
  if (spec && ev.summary !== undefined && ev.summary !== spec.body.summary) {
    const typed = titleFromSummary(ev.summary, task.owner)?.slice(0, 200) ?? null;
    const next = !typed || typed === task.title.trim() ? null : typed;
    if (typed && next !== (task.display_title ?? null)) {
      const from = (task.display_title ?? task.title).slice(0, 200);
      await service.from("tasks").update({ display_title: next }).eq("id", taskId);
      await audit(service, dealId, "task_renamed", { task: taskId, from, to: (next ?? task.title).slice(0, 200) });
      changed = true;
    }
  }
  return changed;
}

/** An appointment moved, renamed, or its place or notes changed in Google. */
async function applyAppointment(service: Service, apptId: string, ev: GoogleEventRead, e: Read, consoleUrl: string): Promise<boolean> {
  const { data: a } = await service
    .from("ai_drafts")
    .select("id, content, owner_id, deal_id, status, owner:profiles!ai_drafts_owner_id_fkey(full_name)")
    .eq("id", apptId)
    .eq("kind", "appointment")
    .maybeSingle();
  if (!a || a.status !== "approved") return false;
  const f = (a.content ?? {}) as unknown as AppointmentFields;
  const who = nameOf(a.owner);
  const spec = f.date && f.start && f.minutes ? appointmentEvent({ id: a.id, consoleUrl, who, fields: { ...f, minutes: f.minutes } }) : null;
  const patch: Partial<AppointmentFields> = {};
  if (e.date && e.date !== f.date) patch.date = e.date;
  if (e.time && e.time !== f.start) patch.start = e.time;
  if (e.minutes && e.minutes >= 5 && e.minutes <= 600 && e.minutes !== f.minutes) patch.minutes = e.minutes;
  if (spec) {
    if (ev.summary !== undefined && ev.summary !== spec.body.summary) {
      const t = titleFromSummary(ev.summary, who)?.slice(0, APPT_LIMITS.title);
      if (t && t !== f.title) patch.title = t;
    }
    const place = (ev.location ?? "").replace(/\s+/g, " ").trim().slice(0, APPT_LIMITS.location);
    if ((ev.location ?? "") !== (spec.body.location ?? "") && place !== (f.location ?? "") && !ACCESS_DETAILS.test(place)) patch.location = place;
    if ((ev.description ?? "") !== (spec.body.description ?? "")) {
      const notes = notesFromDescription(ev.description).slice(0, APPT_LIMITS.notes);
      if (notes !== (f.notes ?? "") && !ACCESS_DETAILS.test(notes)) patch.notes = notes;
    }
  }
  const fields = Object.keys(patch);
  if (!fields.length) return false;
  const { error } = await service.rpc("set_appointment_content", { p_id: apptId, p_content: patch as never });
  if (error) return false;
  const moved = Boolean(patch.date || patch.start);
  const label = (k: string) => ({ date: "date", start: "time", minutes: "length", title: "name", location: "place", notes: "notes" })[k] ?? k;
  if (a.deal_id) await audit(service, a.deal_id, moved ? "appointment_moved" : "appointment_changed", { appointment: apptId, changed: fields.map(label), ...(moved ? { from: `${f.date} ${f.start}`, to: `${patch.date ?? f.date} ${patch.start ?? f.start}` } : {}) });
  const title = moved
    ? `Appointment moved in Google Calendar to ${patch.date ?? f.date} ${patch.start ?? f.start}`
    : `Appointment changed in Google Calendar: ${[...new Set(fields.map(label))].join(", ")}`;
  await bell(service, a.owner_id, "appointment_moved", title, "ai_drafts", apptId);
  return true;
}

/** One calendar's changes since its sync token (a full list when Google says the token is too old). */
async function changesSince(setup: GoogleSetup, access: string, calendarId: string, syncToken: string | null) {
  try {
    return await listEventChanges(setup, access, calendarId, syncToken);
  } catch (e) {
    if (!(e instanceof SyncTokenGoneError)) throw e;
    return listEventChanges(setup, access, calendarId, null);
  }
}

/**
 * Our own write coming back: Google changed it no later than when we saved
 * it. Its contents may be older than the console now is (a rename or a date
 * moved since), so it's never read as a change made in Google.
 */
export function isOwnWrite(ev: GoogleEventRead, savedAt: string | null | undefined): boolean {
  if (!ev.updated || !savedAt) return false;
  const g = Date.parse(ev.updated);
  const ours = Date.parse(savedAt);
  return Number.isFinite(g) && Number.isFinite(ours) && g <= ours;
}

/** The events that no longer say what the console says: the sync that follows writes them back. */
function stale(seen: { key: string; event: GoogleEventRead }[], desired: EventSpec[]): string[] {
  const want = new Map(desired.map((e) => [e.sourceKey, e.body] as const));
  return seen.filter(({ key, event }) => {
    const body = want.get(key);
    return body !== undefined && !matchesSpec(event, body);
  }).map((s) => s.key);
}

/**
 * Reads and applies what changed on every deal calendar since the last sync.
 * Marks events that no longer say what the console says, so the sync that
 * follows writes them back. Throws GoogleReconnectError when Google refuses
 * the token.
 */
export async function pullDealCalendars(setup: GoogleSetup, access: string, consoleUrl: string): Promise<PullOutcome> {
  const service = createServiceSupabase();
  const out: PullOutcome = { applied: 0, restored: 0, failed: 0 };
  const { data: cals } = await service.from("deal_calendars").select("deal_id, google_calendar_id, sync_token");
  const seen: { key: string; event: GoogleEventRead }[] = [];

  for (const cal of cals ?? []) {
    try {
      const feed = await changesSince(setup, access, cal.google_calendar_id, cal.sync_token);
      const { data: stored } = await service.from("deal_calendar_events").select("source_key, google_event_id, updated_at").eq("deal_id", cal.deal_id);
      const byEvent = new Map((stored ?? []).map((s) => [s.google_event_id, s.source_key]));
      const savedAt = new Map((stored ?? []).map((s) => [s.google_event_id, s.updated_at]));

      const change: { coe?: string; rentBackEnd?: string; contingencies?: Record<string, string> } = {};
      const deleted: string[] = [];
      for (const ev of feed.events) {
        const key = byEvent.get(ev.id);
        if (!key) continue; // Not ours: events people add themselves stay theirs.
        const m = KEY.exec(key);
        if (!m) continue;
        const read = readGoogleEvent(ev);
        if (read.deleted) {
          deleted.push(key);
          continue;
        }
        if (isOwnWrite(ev, savedAt.get(ev.id))) continue;
        seen.push({ key, event: ev });
        if (m[1] === "task") {
          if (await applyTask(service, cal.deal_id, m[2]!, ev, read, consoleUrl)) out.applied++;
        } else if (m[1] === "appt") {
          if (await applyAppointment(service, m[2]!, ev, read, consoleUrl)) out.applied++;
        } else if (read.date) {
          if (m[4] === "coe") change.coe = read.date;
          else if (m[4] === "rentback") change.rentBackEnd = read.date;
          else if (m[5]) (change.contingencies ??= {})[m[5]] = read.date;
          // The acceptance date isn't changed from Google: matchesSpec below puts it back.
        }
      }

      if (change.coe || change.rentBackEnd || change.contingencies) {
        const r = await applyDealDates(
          service,
          cal.deal_id,
          (now): DealDatesChange => {
            // Only what really moved: our own writes come back unchanged.
            const c: DealDatesChange = {};
            if (change.coe && change.coe !== now.coe) c.coe = change.coe;
            if (change.rentBackEnd && change.rentBackEnd !== now.rentBackEnd) c.rentBackEnd = change.rentBackEnd;
            for (const [kind, date] of Object.entries(change.contingencies ?? {})) if (kind in now.contingencies && now.contingencies[kind] !== date) (c.contingencies ??= {})[kind] = date;
            return c;
          },
          async (detail) => {
            await audit(service, cal.deal_id, "deal_dates_changed", detail);
          },
        );
        if (r.ok && r.changed) {
          out.applied++;
          await bell(service, r.deal.agent_id, "deal_dates_changed", `Dates changed in Google Calendar on ${r.deal.address}`, "deals", cal.deal_id);
        } else if (!r.ok) out.failed++;
      }

      if (deleted.length) {
        // Forget them, so the sync makes them again.
        await service.from("deal_calendar_events").delete().in("source_key", deleted);
        await audit(service, cal.deal_id, "calendar_event_restored", { events: deleted.length });
        const { data: deal } = await service.from("deals").select("agent_id, address").eq("id", cal.deal_id).maybeSingle();
        if (deal) await bell(service, deal.agent_id, "calendar_event_restored", `Deleted in Google Calendar and put back: ${deleted.length} on ${deal.address}`, "deals", cal.deal_id);
        out.restored += deleted.length;
      }

      await service.from("deal_calendars").update({ sync_token: feed.nextSyncToken }).eq("deal_id", cal.deal_id);
    } catch (e) {
      if (e instanceof GoogleReconnectError) throw e;
      if (!(e instanceof CalendarGoneError)) out.failed++;
    }
  }

  // Anything that now differs from what the console says (key dates' names, the acceptance date,
  // a date that rolled off a weekend, a lockbox code typed in) is written back by the sync that follows.
  if (seen.length) {
    const keys = stale(seen, (await desiredDealCalendars(consoleUrl)).flatMap((d) => d.events));
    if (keys.length) await service.from("deal_calendar_events").update({ content_hash: RESET_HASH }).in("source_key", keys);
  }
  return out;
}

/**
 * The "Vabrato" calendar (0051): appointments that aren't on a deal, moved,
 * renamed, or their place or notes changed there. Deleted ones are put back.
 * `desired` is what the console puts on it (team-calendar.ts).
 */
export async function pullTeamCalendar(setup: GoogleSetup, access: string, calendarId: string, consoleUrl: string, desired: () => Promise<EventSpec[]>): Promise<PullOutcome> {
  const service = createServiceSupabase();
  const out: PullOutcome = { applied: 0, restored: 0, failed: 0 };
  const { data: team } = await service.from("team_calendar").select("sync_token").maybeSingle();
  try {
    const feed = await changesSince(setup, access, calendarId, team?.sync_token ?? null);
    const { data: stored } = await service.from("team_calendar_events").select("source_key, google_event_id, updated_at");
    const byEvent = new Map((stored ?? []).map((s) => [s.google_event_id, s.source_key]));
    const savedAt = new Map((stored ?? []).map((s) => [s.google_event_id, s.updated_at]));
    const seen: { key: string; event: GoogleEventRead }[] = [];
    const deleted: string[] = [];
    for (const ev of feed.events) {
      const key = byEvent.get(ev.id);
      const m = key ? /^appt:([0-9a-f-]{36})$/.exec(key) : null;
      if (!key || !m) continue;
      const read = readGoogleEvent(ev);
      if (read.deleted) {
        deleted.push(key);
        continue;
      }
      if (isOwnWrite(ev, savedAt.get(ev.id))) continue;
      seen.push({ key, event: ev });
      if (await applyAppointment(service, m[1]!, ev, read, consoleUrl)) out.applied++;
    }
    if (deleted.length) {
      await service.from("team_calendar_events").delete().in("source_key", deleted);
      out.restored += deleted.length;
    }
    await service.from("team_calendar").update({ sync_token: feed.nextSyncToken }).eq("singleton", true);
    if (seen.length) {
      const keys = stale(seen, await desired());
      if (keys.length) await service.from("team_calendar_events").update({ content_hash: RESET_HASH }).in("source_key", keys);
    }
  } catch (e) {
    if (e instanceof GoogleReconnectError) throw e;
    if (!(e instanceof CalendarGoneError)) out.failed++;
  }
  return out;
}

type Channel = { channel_id: string | null; channel_resource_id: string | null; channel_expires_at: string | null };
type ChannelPatch = { channel_id: string; channel_resource_id: string; channel_token_hash: string; channel_expires_at: string };

/** A new push channel on one calendar when its current one is missing or ends within a day. */
async function renewChannel(setup: GoogleSetup, access: string, consoleUrl: string, calendarId: string, cur: Channel, save: (c: ChannelPatch) => PromiseLike<unknown>): Promise<boolean> {
  if (cur.channel_id && cur.channel_expires_at && Date.parse(cur.channel_expires_at) > Date.now() + CHANNEL_RENEW_MS) return false;
  const old = cur.channel_id && cur.channel_resource_id ? { id: cur.channel_id, resourceId: cur.channel_resource_id } : null;
  try {
    const id = randomUUID().replace(/-/g, "");
    const token = randomBytes(32).toString("base64url");
    const w = await watchEvents(setup, access, calendarId, { id, address: `${consoleUrl}/api/integrations/google/calendar-push`, token });
    await save({ channel_id: id, channel_resource_id: w.resourceId, channel_token_hash: sha256(token), channel_expires_at: w.expiration ?? new Date(Date.now() + 6 * 24 * 3600_000).toISOString() });
    if (old) await stopChannel(setup, access, old).catch(() => {});
    return true;
  } catch (e) {
    if (e instanceof GoogleReconnectError) throw e;
    return false;
  }
}

/**
 * Keeps a push channel on every deal calendar and on the "Vabrato" calendar,
 * renewed a day before it ends, so Google tells the console about changes.
 * Only for a console on https.
 */
export async function ensureDealWatches(setup: GoogleSetup, access: string, consoleUrl: string, teamCalendarId?: string | null): Promise<number> {
  if (!/^https:\/\//.test(consoleUrl)) return 0;
  const service = createServiceSupabase();
  const { data: cals } = await service.from("deal_calendars").select("deal_id, google_calendar_id, channel_id, channel_resource_id, channel_expires_at");
  let made = 0;
  for (const cal of cals ?? []) {
    if (await renewChannel(setup, access, consoleUrl, cal.google_calendar_id, cal, (c) => service.from("deal_calendars").update(c).eq("deal_id", cal.deal_id))) made++;
  }
  if (teamCalendarId) {
    const { data: team } = await service.from("team_calendar").select("channel_id, channel_resource_id, channel_expires_at").maybeSingle();
    if (team && (await renewChannel(setup, access, consoleUrl, teamCalendarId, team, (c) => service.from("team_calendar").update(c).eq("singleton", true)))) made++;
  }
  return made;
}

/** Whether a push from Google is for one of our channels (a deal calendar or "Vabrato"), with its secret token. */
export async function knownChannel(channelId: string | null, token: string | null): Promise<boolean> {
  if (!channelId || !token || !/^[A-Za-z0-9_-]{1,64}$/.test(channelId) || token.length > 256) return false;
  const service = createServiceSupabase();
  const [{ data: deal }, { data: team }] = await Promise.all([
    service.from("deal_calendars").select("channel_token_hash").eq("channel_id", channelId).maybeSingle(),
    service.from("team_calendar").select("channel_token_hash").eq("channel_id", channelId).maybeSingle(),
  ]);
  const hash = deal?.channel_token_hash ?? team?.channel_token_hash;
  if (!hash) return false;
  const a = Buffer.from(sha256(token));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}
