import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { createServiceSupabase, planTaskDueDate, type DealDatesChange } from "@vabrato/lib";
import {
  CalendarGoneError,
  GoogleReconnectError,
  SyncTokenGoneError,
  listEventChanges,
  matchesSpec,
  readGoogleEvent,
  stopChannel,
  watchEvents,
  type GoogleEventRead,
  type GoogleSetup,
} from "@vabrato/lib/integrations";
import { applyDealDates } from "@/lib/deal-dates-apply";
import { desiredDealCalendars } from "@/lib/deal-calendars";

// Changes made in Google Calendar come back (per-deal calendars PR 1c; owner
// answers 2026-12-01). Each sync first reads what changed on every deal's
// calendar since its sync token and applies it with the console's own rules:
//   * a task moved: its due date (a business day); Graphite (dark grey) in
//     Google: Done, and back again;
//   * a contract date moved (COE, a contingency removal, rent-back end):
//     applied immediately, with tasks and the seller's emails following,
//     audited and the deal's agent told;
//   * an appointment moved: its date, start and length; its owner told;
//   * the acceptance date, or any event deleted in Google: put back;
//   * titles and notes: the console's text is put back.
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

async function audit(service: Service, dealId: string, action: string, detail: Record<string, unknown>) {
  await service.from("staff_audit").insert({ actor_id: null, action, ref_table: "deals", ref_id: dealId, detail: { source: "google", ...detail } as never });
}

async function bell(service: Service, recipient: string | null, kind: string, title: string, refTable: string, refId: string) {
  if (!recipient) return;
  await service.from("staff_notifications").insert({ recipient_id: recipient, kind, title: title.slice(0, 200), ref_table: refTable, ref_id: refId });
}

/** A task moved or recolored in Google. */
async function applyTask(service: Service, dealId: string, taskId: string, e: ReturnType<typeof readGoogleEvent>): Promise<boolean> {
  const [{ data: task }, { data: deal }] = await Promise.all([
    service.from("tasks").select("id, title, due_date, done").eq("id", taskId).eq("deal_id", dealId).maybeSingle(),
    service.from("deals").select("ratification_date, status").eq("id", dealId).maybeSingle(),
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
  return changed;
}

/** An appointment moved in Google. */
async function applyAppointment(service: Service, apptId: string, e: ReturnType<typeof readGoogleEvent>): Promise<boolean> {
  const { data: a } = await service.from("ai_drafts").select("id, content, owner_id, deal_id, status").eq("id", apptId).eq("kind", "appointment").maybeSingle();
  if (!a || a.status !== "approved" || !e.date) return false;
  const f = (a.content ?? {}) as Record<string, unknown>;
  const next = { ...f, date: e.date, ...(e.time ? { start: e.time } : {}), ...(e.minutes && e.minutes >= 5 && e.minutes <= 600 ? { minutes: e.minutes } : {}) };
  if (next.date === f.date && next.start === f.start && next.minutes === f.minutes) return false;
  await service.from("ai_drafts").update({ content: next as never }).eq("id", apptId);
  if (a.deal_id) await audit(service, a.deal_id, "appointment_moved", { appointment: apptId, from: `${f.date} ${f.start}`, to: `${next.date} ${next.start}` });
  await bell(service, a.owner_id, "appointment_moved", `Appointment moved in Google Calendar to ${next.date}${e.time ? ` ${e.time}` : ""}`, "ai_drafts", apptId);
  return true;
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
      let feed: { events: GoogleEventRead[]; nextSyncToken: string | null };
      try {
        feed = await listEventChanges(setup, access, cal.google_calendar_id, cal.sync_token);
      } catch (e) {
        if (!(e instanceof SyncTokenGoneError)) throw e;
        feed = await listEventChanges(setup, access, cal.google_calendar_id, null);
      }
      const { data: stored } = await service.from("deal_calendar_events").select("source_key, google_event_id").eq("deal_id", cal.deal_id);
      const byEvent = new Map((stored ?? []).map((s) => [s.google_event_id, s.source_key]));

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
        seen.push({ key, event: ev });
        if (m[1] === "task") {
          if (await applyTask(service, cal.deal_id, m[2]!, read)) out.applied++;
        } else if (m[1] === "appt") {
          if (await applyAppointment(service, m[2]!, read)) out.applied++;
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

  // Anything that now differs from what the console says (titles, the acceptance date, a date
  // that rolled off a weekend) is written back by the sync that follows.
  if (seen.length) {
    const desired = new Map((await desiredDealCalendars(consoleUrl)).flatMap((d) => d.events.map((e) => [e.sourceKey, e.body] as const)));
    const stale = seen.filter(({ key, event }) => {
      const body = desired.get(key);
      return body !== undefined && !matchesSpec(event, body);
    });
    if (stale.length) await service.from("deal_calendar_events").update({ content_hash: RESET_HASH }).in("source_key", stale.map((s) => s.key));
  }
  return out;
}

/**
 * Keeps a push channel on every deal calendar, renewed a day before it ends,
 * so Google tells the console about changes. Only for a console on https.
 */
export async function ensureDealWatches(setup: GoogleSetup, access: string, consoleUrl: string): Promise<number> {
  if (!/^https:\/\//.test(consoleUrl)) return 0;
  const service = createServiceSupabase();
  const { data: cals } = await service.from("deal_calendars").select("deal_id, google_calendar_id, channel_id, channel_resource_id, channel_expires_at");
  const soon = Date.now() + CHANNEL_RENEW_MS;
  let made = 0;
  for (const cal of cals ?? []) {
    if (cal.channel_id && cal.channel_expires_at && Date.parse(cal.channel_expires_at) > soon) continue;
    const old = cal.channel_id && cal.channel_resource_id ? { id: cal.channel_id, resourceId: cal.channel_resource_id } : null;
    try {
      const id = randomUUID().replace(/-/g, "");
      const token = randomBytes(32).toString("base64url");
      const w = await watchEvents(setup, access, cal.google_calendar_id, { id, address: `${consoleUrl}/api/integrations/google/calendar-push`, token });
      await service
        .from("deal_calendars")
        .update({ channel_id: id, channel_resource_id: w.resourceId, channel_token_hash: sha256(token), channel_expires_at: w.expiration ?? new Date(Date.now() + 6 * 24 * 3600_000).toISOString() })
        .eq("deal_id", cal.deal_id);
      if (old) await stopChannel(setup, access, old).catch(() => {});
      made++;
    } catch (e) {
      if (e instanceof GoogleReconnectError) throw e;
    }
  }
  return made;
}

/** Whether a push from Google is for one of our channels, with its secret token. */
export async function knownChannel(channelId: string | null, token: string | null): Promise<boolean> {
  if (!channelId || !token || !/^[A-Za-z0-9_-]{1,64}$/.test(channelId) || token.length > 256) return false;
  const { data } = await createServiceSupabase().from("deal_calendars").select("channel_token_hash").eq("channel_id", channelId).maybeSingle();
  if (!data?.channel_token_hash) return false;
  const a = Buffer.from(sha256(token));
  const b = Buffer.from(data.channel_token_hash);
  return a.length === b.length && timingSafeEqual(a, b);
}
