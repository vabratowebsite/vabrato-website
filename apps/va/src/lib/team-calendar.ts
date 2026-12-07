import { createServiceSupabase } from "@vabrato/lib";
import {
  accessTokenFor,
  appointmentEvent,
  calendarApi,
  calendarExists,
  createCalendar,
  decryptToken,
  GoogleError,
  GoogleReconnectError,
  googleSetup,
  planSync,
  revokeToken,
  runSync,
  TokenDecryptError,
  type EventSpec,
  type GoogleSetup,
} from "@vabrato/lib/integrations";
import { addDaysISO, pacificToday, type AppointmentFields } from "@/lib/appointment-kinds";
import { ensureDealWatches, pullDealCalendars, pullTeamCalendar } from "@/lib/calendar-inbound";
import { syncDealCalendars } from "@/lib/deal-calendars";

// The team Google Calendar (0045; replaces the per-person calendars of
// Integrations PR 1). An admin connects one Google account once; the console
// makes a calendar called "Vabrato" there and keeps it matching what the
// console says: approved appointments that aren't on a deal, each titled with
// who it's for. The owner shares that calendar with the team in Google
// Calendar. Since 0051 changes made there come back too (calendar-inbound.ts).
// Since 0049 each real deal also has its own calendar in the same
// account (deal-calendars.ts), shared with the team by the console, and the
// same sync keeps those up to date. Server only (service role); nothing here
// throws to the caller, so a failed sync never blocks the action that started it.

export const CALENDAR_FLAG = "integration_google_calendar";
export const TEAM_CALENDAR_NAME = "Vabrato";
const TIME_ZONE = "America/Los_Angeles";
const DESCRIPTION = "Appointments that aren't on a deal, from the Vabrato console. Each deal has its own calendar. Moving or renaming an appointment here, or changing its place or notes, changes it in the console too.";

/** Approved appointments this far back still sync; older ones are left as they are. */
const LOOKBACK_DAYS = 60;
/** How long one sync may hold the lease before another may take over. */
const LEASE_MS = 2 * 60_000;

export type CalendarReady = { on: true; setup: GoogleSetup } | { on: false; reason: "off" | "not_set_up"; missing?: string[] };

/** Whether the team calendar can be used now: the switch is on and the env is set. */
export async function teamCalendarReady(): Promise<CalendarReady> {
  const service = createServiceSupabase();
  const { data } = await service.from("feature_flags").select("enabled").eq("key", CALENDAR_FLAG).maybeSingle();
  if (!data?.enabled) return { on: false, reason: "off" };
  const s = googleSetup();
  return s.ok ? { on: true, setup: s.setup } : { on: false, reason: "not_set_up", missing: s.missing };
}

export const consoleOrigin = () => (process.env.CONSOLE_URL?.trim() || "https://console.vabrato.com").replace(/\/+$/, "");

export type SyncResult =
  | {
      status: "synced";
      changes: number;
      failed: number;
      capped: boolean;
      recreated: boolean;
      /** Deal calendars (0049): how many are up to date, and whether sharing them needs a reconnect. */
      deals?: { calendars: number; created: number; deleted: number; sharingNeedsReconnect: boolean };
    }
  | { status: "not_connected" | "off" | "reconnect" | "failed" | "busy" | "calendar_gone" };

const nameOf = (p: { full_name: string | null } | null | undefined) => p?.full_name?.trim() || null;

/**
 * What should be on the "Vabrato" calendar now: approved appointments that
 * aren't on a deal (lead calls, showings). Deals' dates, tasks and
 * appointments are on each deal's own calendar (0049, deal-calendars.ts).
 */
export async function desiredTeamEvents(): Promise<EventSpec[]> {
  const service = createServiceSupabase();
  const since = addDaysISO(pacificToday(), -LOOKBACK_DAYS);
  const origin = consoleOrigin();
  const out: EventSpec[] = [];
  const { data: appts } = await service
    .from("ai_drafts")
    .select("id, content, deal_id, owner:profiles!ai_drafts_owner_id_fkey(full_name)")
    .eq("kind", "appointment")
    .eq("status", "approved")
    .is("deal_id", null)
    .gte("content->>date", since)
    .limit(1000);
  for (const a of appts ?? []) {
    const f = a.content as unknown as AppointmentFields;
    const e =
      f?.date && f.start && f.minutes
        ? appointmentEvent({ id: a.id, consoleUrl: origin, who: nameOf(a.owner as { full_name: string | null } | null), fields: { ...f, minutes: f.minutes } })
        : null;
    if (e) out.push(e);
  }
  return out;
}

type Mark = {
  last_error?: "reconnect" | "sync_failed" | "calendar_gone" | null;
  last_synced_at?: string;
  calendar_id?: string | null;
  calendar_name?: string | null;
  sync_lock_until?: string | null;
  pull_requested_at?: string | null;
  sync_token?: string | null;
  channel_id?: string | null;
  channel_resource_id?: string | null;
  channel_token_hash?: string | null;
  channel_expires_at?: string | null;
};
const mark = (patch: Mark) => createServiceSupabase().from("team_calendar").update(patch).eq("singleton", true);

/** Takes the sync lease if it's free (or its holder ran out of time). */
async function takeLease(): Promise<boolean> {
  // Two conditional updates (free, then expired), each atomic: PostgREST's
  // `or` filter on an update fails for a column the update doesn't set.
  const now = new Date();
  const lease = { sync_lock_until: new Date(now.getTime() + LEASE_MS).toISOString() };
  const service = createServiceSupabase();
  const { data: free } = await service.from("team_calendar").update(lease).eq("singleton", true).is("sync_lock_until", null).select("singleton");
  if (free?.length) return true;
  const { data: expired } = await service.from("team_calendar").update(lease).eq("singleton", true).lt("sync_lock_until", now.toISOString()).select("singleton");
  return Boolean(expired?.length);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A new "Vabrato" calendar in the connected account; what we put on the old one is forgotten. */
async function newCalendar(setup: GoogleSetup, access: string): Promise<string> {
  const id = await createCalendar(setup, access, { name: TEAM_CALENDAR_NAME, timeZone: TIME_ZONE, description: DESCRIPTION });
  const service = createServiceSupabase();
  await service.from("team_calendar_events").delete().neq("source_key", "");
  await mark({ calendar_id: id, calendar_name: TEAM_CALENDAR_NAME, sync_token: null, channel_id: null, channel_resource_id: null, channel_token_hash: null, channel_expires_at: null });
  return id;
}

/**
 * Makes the team calendar match the console. Never throws. One sync runs at a
 * time: with `wait`, it waits (up to about half a minute) for one already
 * running to finish, so the change that started it isn't missed.
 */
export async function syncTeamCalendar(o: { wait?: boolean } = {}): Promise<SyncResult> {
  let r: CalendarReady;
  try {
    r = await teamCalendarReady();
    if (!r.on) return { status: "off" };
    const { data: exists } = await createServiceSupabase().from("team_calendar").select("singleton").maybeSingle();
    if (!exists) return { status: "not_connected" };
  } catch {
    return { status: "off" };
  }
  let leased = false;
  try {
    for (let i = 0; i < (o.wait ? 15 : 1) && !(leased = await takeLease()); i++) if (o.wait) await sleep(2000);
    if (!leased) return { status: "busy" };
    // Google may say something changed while this runs (often our own writes): then run once
    // more, at most twice, so nothing it reported is left unread.
    let result: SyncResult = { status: "failed" };
    for (let round = 0; round < 3; round++) {
      const started = new Date().toISOString();
      result = await syncHoldingLease(r.setup);
      if (result.status !== "synced") break;
      const { data: req } = await createServiceSupabase().from("team_calendar").select("pull_requested_at").maybeSingle();
      if (!req?.pull_requested_at || req.pull_requested_at < started) break;
      await mark({ sync_lock_until: new Date(Date.now() + LEASE_MS).toISOString() });
    }
    return result;
  } catch {
    return { status: "failed" };
  } finally {
    if (leased) await mark({ sync_lock_until: null }).then(
      () => {},
      () => {},
    );
  }
}

async function syncHoldingLease(setup: GoogleSetup): Promise<SyncResult> {
  const service = createServiceSupabase();
  const { data: conn } = await service.from("team_calendar").select("token_ciphertext, calendar_id, scopes, account_email").maybeSingle();
  if (!conn) return { status: "not_connected" };
  let stage: "token" | "calendar" | "events" = "token";
  try {
    const access = await accessTokenFor(setup, decryptToken(conn.token_ciphertext, setup.key));
    stage = "calendar";
    let recreated = false;
    let calendarId = conn.calendar_id;
    if (!calendarId || !(await calendarExists(setup, access, calendarId))) {
      calendarId = await newCalendar(setup, access);
      recreated = Boolean(conn.calendar_id);
    }
    stage = "events";
    let changes = 0;
    let failed = 0;
    let capped = false;
    // First what people changed in Google (PR 1c; "Vabrato" since 0051), then the console's state
    // written back. A calendar just made has nothing to read.
    const origin = consoleOrigin();
    const pulled = recreated ? { applied: 0, failed: 0 } : await pullTeamCalendar(setup, access, calendarId, origin, desiredTeamEvents);
    const pulledDeals = await pullDealCalendars(setup, access, origin);
    changes += pulled.applied + pulledDeals.applied;
    failed += pulled.failed + pulledDeals.failed;
    // Twice at most: once more if the calendar disappears partway through.
    for (let attempt = 0; attempt < 2; attempt++) {
      const [desired, { data: stored }] = await Promise.all([desiredTeamEvents(), service.from("team_calendar_events").select("source_key, google_event_id, content_hash")]);
      const result = await runSync(planSync(desired, stored ?? []), calendarApi(setup, access, calendarId));
      if (result.saved.length) {
        await service.from("team_calendar_events").upsert(
          result.saved.map((s) => ({ ...s, updated_at: new Date().toISOString() })),
          { onConflict: "source_key" },
        );
      }
      if (result.removed.length) await service.from("team_calendar_events").delete().in("source_key", result.removed);
      if (result.reconnect) throw new GoogleReconnectError();
      changes += result.saved.length + result.removed.length;
      failed += result.failed;
      capped = result.capped;
      if (!result.calendarGone) break;
      if (attempt === 1) throw new CalendarStillGone();
      stage = "calendar";
      calendarId = await newCalendar(setup, access);
      recreated = true;
      stage = "events";
    }
    // Each deal's own calendar (0049), in the same account and under the same lease.
    const deals = await syncDealCalendars(setup, access, { scopes: conn.scopes ?? [], ownerEmail: conn.account_email, consoleUrl: origin });
    await ensureDealWatches(setup, access, origin, calendarId).catch((e: unknown) => {
      if (e instanceof GoogleReconnectError) throw e;
    });
    changes += deals.changes + deals.created + deals.deleted;
    failed += deals.failed;
    capped = capped || deals.capped;
    await mark({ last_error: failed ? "sync_failed" : null, last_synced_at: new Date().toISOString() });
    return {
      status: "synced",
      changes,
      failed,
      capped,
      recreated,
      deals: { calendars: deals.calendars, created: deals.created, deleted: deals.deleted, sharingNeedsReconnect: deals.sharingNeedsReconnect },
    };
  } catch (e) {
    // A token Google refused, one we can't read, or one without calendar access (403): reconnect.
    if (e instanceof GoogleReconnectError || e instanceof TokenDecryptError || (stage === "calendar" && e instanceof GoogleError && e.status === 403)) {
      await mark({ last_error: "reconnect" });
      return { status: "reconnect" };
    }
    if (stage === "calendar" || e instanceof CalendarStillGone) {
      await mark({ last_error: "calendar_gone" });
      return { status: "calendar_gone" };
    }
    await mark({ last_error: "sync_failed" });
    return { status: "failed" };
  }
}

class CalendarStillGone extends Error {}

/**
 * Google said a calendar changed (a push, PR 1c): note it, and sync now if no
 * sync is running. One that is running sees the note and runs once more.
 */
export async function requestCalendarPull(): Promise<SyncResult> {
  await mark({ pull_requested_at: new Date().toISOString() }).then(
    () => {},
    () => {},
  );
  return syncTeamCalendar();
}

/**
 * Whether a Google account is also used by another stored connection. Google
 * ends an account's whole grant to the console when any of its tokens is
 * revoked, so a token is revoked only when nothing else uses that account.
 */
export async function googleAccountShared(email: string | null, except: { team?: boolean; profileId?: string }): Promise<boolean> {
  if (!email) return false;
  const service = createServiceSupabase();
  const want = email.trim().toLowerCase();
  const [{ data: team }, { data: people }] = await Promise.all([
    except.team ? Promise.resolve({ data: null }) : service.from("team_calendar").select("account_email").maybeSingle(),
    service.from("staff_connections").select("profile_id, account_email").eq("provider", "google"),
  ]);
  if (team?.account_email?.toLowerCase() === want) return true;
  return (people ?? []).some((p) => p.profile_id !== except.profileId && p.account_email?.toLowerCase() === want);
}

/**
 * Disconnects the team calendar: revokes the console's access (unless the same
 * Google account is also someone's Drive connection) and forgets the
 * calendars ("Vabrato" and the deals' own). They stay in Google; the owner
 * can delete them there. Our records go even if Google can't be reached.
 */
export async function disconnectTeamCalendar(): Promise<{ revoked: boolean; shared: boolean }> {
  const service = createServiceSupabase();
  const { data: conn } = await service.from("team_calendar").select("token_ciphertext, account_email").maybeSingle();
  let revoked = !conn;
  let shared = false;
  const s = googleSetup();
  if (conn) {
    shared = await googleAccountShared(conn.account_email, { team: true }).catch(() => false);
    if (shared) revoked = true;
    else if (s.ok) {
      try {
        await revokeToken(s.setup, decryptToken(conn.token_ciphertext, s.setup.key));
        revoked = true;
      } catch {
        revoked = false;
      }
    }
  }
  await service.from("team_calendar_events").delete().neq("source_key", "");
  await service.from("deal_calendar_events").delete().neq("source_key", "");
  await service.from("deal_calendars").delete().neq("deal_id", "00000000-0000-0000-0000-000000000000");
  await service.from("team_calendar").delete().eq("singleton", true);
  return { revoked, shared };
}

/**
 * Disconnects a person's Google Drive imports: revokes the console's access
 * (unless the same Google account holds the team calendar) and deletes our
 * record. Files already imported stay on their deals.
 */
export async function disconnectGoogleDrive(profileId: string): Promise<{ revoked: boolean; shared: boolean }> {
  const service = createServiceSupabase();
  const { data: conn } = await service.from("staff_connections").select("token_ciphertext, account_email").eq("profile_id", profileId).eq("provider", "google").maybeSingle();
  let revoked = !conn;
  let shared = false;
  const s = googleSetup();
  if (conn) {
    shared = await googleAccountShared(conn.account_email, { profileId }).catch(() => false);
    if (shared) revoked = true;
    else if (s.ok) {
      try {
        await revokeToken(s.setup, decryptToken(conn.token_ciphertext, s.setup.key));
        revoked = true;
      } catch {
        revoked = false;
      }
    }
  }
  await service.from("staff_connections").delete().eq("profile_id", profileId).eq("provider", "google");
  return { revoked, shared };
}
