import { createServiceSupabase } from "@vabrato/lib";
import {
  CALENDAR_ACL_SCOPE,
  CalendarGoneError,
  GoogleReconnectError,
  MAX_CHANGES_PER_SYNC,
  appointmentEvent,
  calendarApi,
  calendarSharing,
  createCalendar,
  deleteCalendar,
  keyDateEvents,
  stopChannel,
  planSync,
  renameCalendar,
  runSync,
  taskEvent,
  type EventSpec,
  type GoogleSetup,
} from "@vabrato/lib/integrations";
import { addDaysISO, pacificToday, type AppointmentFields } from "@/lib/appointment-kinds";

// One Google calendar per deal (0049; owner answers 2026-12-01). In the team
// calendar's Google account, each real deal gets a calendar named after the
// property, shared with every staff member ("Make changes to events"),
// holding its key dates, every task (Graphite once done) and its approved
// appointments. Server only (service role). Runs inside the team calendar's
// sync, under its lease, so only one sync touches Google at a time.

const TIME_ZONE = "America/Los_Angeles";
const DESCRIPTION = "Key dates, tasks and appointments for this sale, from the Vabrato console. Done tasks are dark grey.";
/** Appointments and deals this far back still sync (as on the team calendar). */
const LOOKBACK_DAYS = 60;
/** A closed deal keeps its calendar this much longer, then it's deleted. */
const CLOSED_KEEP_DAYS = 120;
/** Google limits how many calendars an account makes in a short time: at most this many per sync. */
export const MAX_NEW_CALENDARS_PER_SYNC = 20;
const STAFF_ROLES = ["admin", "agent", "va", "tc"] as const;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export interface DealCalendarSpec {
  dealId: string;
  name: string;
  events: EventSpec[];
}

const nameOf = (p: { full_name: string | null } | null | undefined) => p?.full_name?.trim() || null;
/** The calendar's name: the property address, trimmed to Google's comfortable length. */
export const calendarName = (address: string) => {
  const a = address.replace(/\s+/g, " ").trim() || "Deal";
  return a.length > 200 ? `${a.slice(0, 199)}…` : a;
};

/** What each deal's calendar should hold now. Test, cancelled and long-closed deals have none. */
export async function desiredDealCalendars(consoleUrl: string): Promise<DealCalendarSpec[]> {
  const service = createServiceSupabase();
  const since = addDaysISO(pacificToday(), -LOOKBACK_DAYS);
  const { data: deals } = await service
    .from("deals")
    .select("id, address, status, ratification_date, days_to_close, rent_back_days, is_test, agent:profiles!deals_agent_id_fkey(full_name)")
    .neq("status", "cancelled")
    .eq("is_test", false)
    .limit(1000);
  const live = (deals ?? []).filter((d) => !(d.status === "closed" && d.ratification_date < addDaysISO(since, -CLOSED_KEEP_DAYS)));
  if (!live.length) return [];
  const ids = live.map((d) => d.id);
  const [{ data: cons }, { data: tasks }, { data: appts }] = await Promise.all([
    service.from("deal_contingencies").select("deal_id, kind, due_date").in("deal_id", ids),
    service.from("tasks").select("id, deal_id, title, display_title, owner, due_date, done").in("deal_id", ids).limit(20000),
    service
      .from("ai_drafts")
      .select("id, content, deal_id, owner:profiles!ai_drafts_owner_id_fkey(full_name)")
      .eq("kind", "appointment")
      .eq("status", "approved")
      .in("deal_id", ids)
      .gte("content->>date", since)
      .limit(1000),
  ]);
  return live.map((d) => {
    const who = nameOf(d.agent as { full_name: string | null } | null);
    const deal = { id: d.id, address: d.address, status: d.status as "active" | "closed", ratification_date: d.ratification_date, days_to_close: d.days_to_close, rent_back_days: d.rent_back_days, who };
    const events: EventSpec[] = keyDateEvents(deal, (cons ?? []).filter((c) => c.deal_id === d.id), consoleUrl, { acceptance: true });
    for (const t of (tasks ?? []).filter((x) => x.deal_id === d.id)) {
      const e = taskEvent(t, deal, consoleUrl);
      if (e) events.push(e);
    }
    for (const a of (appts ?? []).filter((x) => x.deal_id === d.id)) {
      const f = a.content as unknown as AppointmentFields;
      const e = f?.date && f.start && f.minutes ? appointmentEvent({ id: a.id, consoleUrl, who: nameOf(a.owner as { full_name: string | null } | null), fields: { ...f, minutes: f.minutes } }) : null;
      if (e) events.push(e);
    }
    return { dealId: d.id, name: calendarName(d.address), events };
  });
}

/** Who every deal calendar is shared with: each staff member's Google account, not the owner's own. */
export async function teamGoogleAccounts(ownerEmail: string | null): Promise<string[]> {
  const { data } = await createServiceSupabase().from("profiles").select("email, google_calendar_email, role").in("role", [...STAFF_ROLES]);
  const owner = ownerEmail?.trim().toLowerCase();
  const out = new Set<string>();
  for (const p of data ?? []) {
    const e = (p.google_calendar_email || p.email || "").trim().toLowerCase();
    if (EMAIL.test(e) && e.length <= 254 && e !== owner) out.add(e);
  }
  return [...out].sort();
}

/** Who to add and who to take away, given who a calendar is shared with now. */
export function sharingPlan(have: readonly string[], want: readonly string[]): { add: string[]; remove: string[] } {
  const h = new Set(have);
  const w = new Set(want);
  return { add: want.filter((e) => !h.has(e)), remove: have.filter((e) => !w.has(e)) };
}

export interface DealCalendarsOutcome {
  calendars: number;
  created: number;
  deleted: number;
  changes: number;
  failed: number;
  capped: boolean;
  /** The connection can't share calendars yet (made before 2026-12-01): an admin reconnects. */
  sharingNeedsReconnect: boolean;
}

/**
 * Makes every deal's calendar match the console: creates, renames and deletes
 * calendars, syncs their events and sharing. Throws GoogleReconnectError when
 * Google refuses the token; any other failure is counted and the rest go on.
 */
export async function syncDealCalendars(setup: GoogleSetup, access: string, o: { scopes: string[]; ownerEmail: string | null; consoleUrl: string }): Promise<DealCalendarsOutcome> {
  const service = createServiceSupabase();
  const canShare = o.scopes.includes(CALENDAR_ACL_SCOPE);
  const [desired, { data: storedCals }, { data: storedEvents }, team] = await Promise.all([
    desiredDealCalendars(o.consoleUrl),
    service.from("deal_calendars").select("deal_id, google_calendar_id, name, shared_with, channel_id, channel_resource_id"),
    service.from("deal_calendar_events").select("deal_id, source_key, google_event_id, content_hash"),
    canShare ? teamGoogleAccounts(o.ownerEmail) : Promise.resolve([] as string[]),
  ]);
  const cals = new Map((storedCals ?? []).map((c) => [c.deal_id, c]));
  const out: DealCalendarsOutcome = { calendars: 0, created: 0, deleted: 0, changes: 0, failed: 0, capped: false, sharingNeedsReconnect: !canShare };
  let budget = MAX_CHANGES_PER_SYNC;

  const newCalendar = async (spec: DealCalendarSpec) => {
    const id = await createCalendar(setup, access, { name: spec.name, timeZone: TIME_ZONE, description: DESCRIPTION });
    // A new calendar starts a new change feed and needs its own push channel (PR 1c).
    const row = {
      deal_id: spec.dealId,
      google_calendar_id: id,
      name: spec.name,
      shared_with: [] as string[],
      sync_token: null,
      channel_id: null as string | null,
      channel_resource_id: null as string | null,
      channel_token_hash: null,
      channel_expires_at: null,
    };
    await service.from("deal_calendar_events").delete().eq("deal_id", spec.dealId);
    const { error } = await service.from("deal_calendars").upsert(row, { onConflict: "deal_id" });
    if (error) throw new Error("deal_calendars write failed");
    cals.set(spec.dealId, row);
    out.created++;
    return row;
  };

  for (const spec of desired) {
    try {
      let cal = cals.get(spec.dealId);
      if (!cal) {
        if (out.created >= MAX_NEW_CALENDARS_PER_SYNC || budget <= 0) {
          out.capped = true;
          continue;
        }
        cal = await newCalendar(spec);
      } else if (cal.name !== spec.name) {
        try {
          await renameCalendar(setup, access, cal.google_calendar_id, spec.name);
          await service.from("deal_calendars").update({ name: spec.name }).eq("deal_id", spec.dealId);
        } catch (e) {
          if (!(e instanceof CalendarGoneError)) throw e;
          cal = await newCalendar(spec);
        }
      }

      // Events: twice at most, once more if the calendar was deleted in Google partway.
      for (let attempt = 0; attempt < 2; attempt++) {
        const stored = attempt === 0 ? (storedEvents ?? []).filter((e) => e.deal_id === spec.dealId) : [];
        const result = await runSync(planSync(spec.events, stored), calendarApi(setup, access, cal.google_calendar_id), Math.max(budget, 0));
        if (result.saved.length) {
          await service.from("deal_calendar_events").upsert(
            result.saved.map((s) => ({ ...s, deal_id: spec.dealId, updated_at: new Date().toISOString() })),
            { onConflict: "source_key" },
          );
        }
        if (result.removed.length) await service.from("deal_calendar_events").delete().in("source_key", result.removed);
        if (result.reconnect) throw new GoogleReconnectError();
        const n = result.saved.length + result.removed.length;
        out.changes += n;
        budget -= n;
        out.failed += result.failed;
        if (result.capped) out.capped = true;
        if (!result.calendarGone) break;
        if (attempt === 1) throw new CalendarGoneError();
        cal = await newCalendar(spec);
      }

      // Sharing with the team: Google emails each person a link to add the calendar.
      if (canShare) {
        const { add, remove } = sharingPlan(cal.shared_with ?? [], team);
        if (add.length || remove.length) {
          const now = new Set(cal.shared_with ?? []);
          const share = calendarSharing(setup, access, cal.google_calendar_id);
          for (const e of add) {
            try {
              await share.share(e);
              now.add(e);
            } catch (err) {
              if (err instanceof GoogleReconnectError) throw err;
              out.failed++;
            }
          }
          for (const e of remove) {
            try {
              await share.unshare(e);
              now.delete(e);
            } catch (err) {
              if (err instanceof GoogleReconnectError) throw err;
              out.failed++;
            }
          }
          await service.from("deal_calendars").update({ shared_with: [...now].sort() }).eq("deal_id", spec.dealId);
        }
      }
      await service.from("deal_calendars").update({ last_synced_at: new Date().toISOString() }).eq("deal_id", spec.dealId);
      out.calendars++;
    } catch (e) {
      if (e instanceof GoogleReconnectError) throw e;
      out.failed++;
    }
  }

  // Calendars whose deal is cancelled, a test, closed long ago or deleted: delete them in Google.
  const keep = new Set(desired.map((d) => d.dealId));
  for (const [dealId, cal] of cals) {
    if (keep.has(dealId)) continue;
    try {
      if (cal.channel_id && cal.channel_resource_id) await stopChannel(setup, access, { id: cal.channel_id, resourceId: cal.channel_resource_id }).catch(() => {});
      await deleteCalendar(setup, access, cal.google_calendar_id);
      await service.from("deal_calendar_events").delete().eq("deal_id", dealId);
      await service.from("deal_calendars").delete().eq("deal_id", dealId);
      out.deleted++;
    } catch (e) {
      if (e instanceof GoogleReconnectError) throw e;
      out.failed++;
    }
  }
  return out;
}
