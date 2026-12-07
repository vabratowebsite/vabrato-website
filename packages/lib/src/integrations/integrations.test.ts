import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { appointmentEvent, eventHash, keyDateEvents, matchesSpec, MAX_CHANGES_PER_SYNC, notesFromDescription, planSync, plainText, readGoogleEvent, runSync, taskEvent, taskName, titleFromSummary, type EventSpec } from "./calendar-events";
import { decryptToken, encryptToken, tokenKey, TokenDecryptError, TokenKeyError } from "./crypto";
import { createFakeGoogle, fakeFetch } from "./fake-google";
import {
  accessTokenFor,
  accountEmail,
  CALENDAR_ACL_SCOPE,
  CALENDAR_SCOPE,
  calendarApi,
  calendarExists,
  calendarSharing,
  CalendarGoneError,
  consentUrl,
  createCalendar,
  deleteCalendar,
  DONE_COLOR_ID,
  listEventChanges,
  renameCalendar,
  stopChannel,
  SyncTokenGoneError,
  TEAM_CALENDAR_SCOPES,
  watchEvents,
  DRIVE_SCOPE, exchangeCode, GoogleError, GoogleReconnectError, googleSetup, newPkce, newState, pkceChallenge, revokeToken, type GoogleSetup } from "./google";

// Integrations PR 1: token encryption, the Google OAuth and Calendar client
// against the fake, the events we build and the sync. Fictional data only.

const KEY_B64 = randomBytes(32).toString("base64");
const ENV = {
  GOOGLE_INTEGRATION_CLIENT_ID: "fake-client.apps.example.test",
  GOOGLE_INTEGRATION_CLIENT_SECRET: "fake-secret",
  INTEGRATIONS_TOKEN_KEY: KEY_B64,
  GOOGLE_ACCOUNTS_BASE_URL: "http://fake-google.test",
  GOOGLE_OAUTH_BASE_URL: "http://fake-google.test",
  GOOGLE_API_BASE_URL: "http://fake-google.test/",
};
const setupOf = (env: Record<string, string | undefined> = ENV): GoogleSetup => {
  const s = googleSetup(env);
  if (!s.ok) throw new Error(s.missing.join());
  return s.setup;
};
const REDIRECT = "http://console.test/integrations/google/callback";

describe("token encryption", () => {
  const key = tokenKey(KEY_B64);

  it("round-trips, with a fresh IV each time", () => {
    const a = encryptToken("1//fake-refresh-token", key);
    const b = encryptToken("1//fake-refresh-token", key);
    expect(a).not.toBe(b);
    expect(a.startsWith("v1.")).toBe(true);
    expect(a).not.toContain("fake-refresh-token");
    expect(decryptToken(a, key)).toBe("1//fake-refresh-token");
  });

  it("refuses a changed ciphertext, tag or version, and the wrong key", () => {
    const c = encryptToken("1//fake-refresh-token", key);
    const [v, iv, body, tag] = c.split(".") as [string, string, string, string];
    const flip = (s: string) => (s[0] === "A" ? "B" : "A") + s.slice(1);
    expect(() => decryptToken([v, iv, flip(body), tag].join("."), key)).toThrow(TokenDecryptError);
    expect(() => decryptToken([v, iv, body, flip(tag)].join("."), key)).toThrow(TokenDecryptError);
    expect(() => decryptToken([v, iv, body, tag.slice(0, 8)].join("."), key)).toThrow(TokenDecryptError);
    expect(() => decryptToken(["v2", iv, body, tag].join("."), key)).toThrow(TokenDecryptError);
    expect(() => decryptToken(c, tokenKey(randomBytes(32).toString("base64")))).toThrow(TokenDecryptError);
    expect(() => decryptToken("not-a-token", key)).toThrow(TokenDecryptError);
  });

  it("needs a 32-byte key, and the error names no value", () => {
    expect(() => tokenKey(undefined)).toThrow(TokenKeyError);
    expect(() => tokenKey(randomBytes(16).toString("base64"))).toThrow(TokenKeyError);
    expect(() => tokenKey("not base64 at all!")).toThrow(TokenKeyError);
    expect(tokenKey(randomBytes(32).toString("base64url"))).toHaveLength(32);
    try {
      tokenKey("c2hvcnQ=");
    } catch (e) {
      expect((e as Error).message).not.toContain("c2hvcnQ");
    }
  });
});

describe("Google setup", () => {
  it("names what's missing, never values", () => {
    expect(googleSetup({})).toEqual({ ok: false, missing: ["GOOGLE_INTEGRATION_CLIENT_ID", "GOOGLE_INTEGRATION_CLIENT_SECRET", "INTEGRATIONS_TOKEN_KEY"] });
    expect(googleSetup({ ...ENV, INTEGRATIONS_TOKEN_KEY: "short" })).toEqual({ ok: false, missing: ["INTEGRATIONS_TOKEN_KEY"] });
  });

  it("defaults to Google's own addresses", () => {
    const s = setupOf({ GOOGLE_INTEGRATION_CLIENT_ID: "x", GOOGLE_INTEGRATION_CLIENT_SECRET: "y", INTEGRATIONS_TOKEN_KEY: KEY_B64 });
    expect([s.accountsBase, s.oauthBase, s.apiBase]).toEqual(["https://accounts.google.com", "https://oauth2.googleapis.com", "https://www.googleapis.com"]);
    expect(setupOf().apiBase).toBe("http://fake-google.test");
  });

  it("asks for offline access to calendars it makes (not the person's others), with PKCE and our state", () => {
    const { challenge } = newPkce();
    const url = new URL(consentUrl(setupOf(), { redirectUri: REDIRECT, state: "st", challenge }));
    expect(url.pathname).toBe("/o/oauth2/v2/auth");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: ENV.GOOGLE_INTEGRATION_CLIENT_ID,
      redirect_uri: REDIRECT,
      scope: "openid email https://www.googleapis.com/auth/calendar.app.created",
      include_granted_scopes: "true",
      access_type: "offline",
      state: "st",
      code_challenge: challenge,
      code_challenge_method: "S256",
    });
    expect(url.toString()).not.toContain(ENV.GOOGLE_INTEGRATION_CLIENT_SECRET);
    expect(newState()).not.toBe(newState());
    const own = new URL(consentUrl(setupOf(), { redirectUri: REDIRECT, state: "st", challenge, includeGranted: false }));
    expect(own.searchParams.get("include_granted_scopes")).toBe("false");
  });
});

/** Runs the consent step against the fake and returns the code it redirects with. */
async function consent(g: ReturnType<typeof createFakeGoogle>, challenge: string, state = "st"): Promise<string> {
  const res = await g.handle(new Request(consentUrl(setupOf(), { redirectUri: REDIRECT, state, challenge })));
  const to = new URL(res.headers.get("location")!);
  expect(to.searchParams.get("state")).toBe(state);
  return to.searchParams.get("code")!;
}

describe("Google OAuth against the fake", () => {
  it("revoking one token ends the account's whole grant, like Google", async () => {
    const g = createFakeGoogle({ email: "admin@example.test" });
    const f = fakeFetch(g);
    const s = setupOf();
    const one = newPkce();
    const a = await exchangeCode(s, { code: await consent(g, one.challenge), verifier: one.verifier, redirectUri: REDIRECT }, f);
    const two = newPkce();
    const b = await exchangeCode(s, { code: await consent(g, two.challenge), verifier: two.verifier, redirectUri: REDIRECT }, f);
    await revokeToken(s, a.refreshToken, f);
    await expect(accessTokenFor(s, b.refreshToken, f)).rejects.toThrow(GoogleReconnectError);
  });

  it("exchanges the code with the right verifier, then refreshes and revokes", async () => {
    const g = createFakeGoogle({ email: "Agent@Example.test" });
    const f = fakeFetch(g);
    const s = setupOf();
    const { verifier, challenge } = newPkce();
    const code = await consent(g, challenge);
    const t = await exchangeCode(s, { code, verifier, redirectUri: REDIRECT }, f);
    expect(t.scopes).toContain("https://www.googleapis.com/auth/calendar.app.created");
    expect(await accountEmail(s, t.accessToken, f)).toEqual({ email: "agent@example.test", verified: true });
    const fresh = await accessTokenFor(s, t.refreshToken, f);
    expect(fresh).not.toBe(t.accessToken);
    await revokeToken(s, t.refreshToken, f);
    await expect(accessTokenFor(s, t.refreshToken, f)).rejects.toThrow(GoogleReconnectError);
    await revokeToken(s, t.refreshToken, f); // already revoked: fine
    expect(JSON.stringify(g.log)).not.toContain(t.refreshToken);
  });

  it("refuses a wrong verifier or a reused code", async () => {
    const g = createFakeGoogle();
    const f = fakeFetch(g);
    const { verifier, challenge } = newPkce();
    const code = await consent(g, challenge);
    await expect(exchangeCode(setupOf(), { code, verifier: newPkce().verifier, redirectUri: REDIRECT }, f)).rejects.toThrow(GoogleReconnectError);
    await expect(exchangeCode(setupOf(), { code, verifier, redirectUri: REDIRECT }, f)).rejects.toThrow(GoogleReconnectError);
    expect(pkceChallenge(verifier)).toBe(challenge);
  });

  it("reports an unverified email", async () => {
    const g = createFakeGoogle({ emailVerified: false });
    const f = fakeFetch(g);
    const { verifier, challenge } = newPkce();
    const t = await exchangeCode(setupOf(), { code: await consent(g, challenge), verifier, redirectUri: REDIRECT }, f);
    expect((await accountEmail(setupOf(), t.accessToken, f)).verified).toBe(false);
  });

  it("an unreachable Google is a GoogleError with no details", async () => {
    const down = (async () => {
      throw new Error("connect ECONNREFUSED with secrets");
    }) as unknown as typeof fetch;
    await expect(accessTokenFor(setupOf(), "1//x", down)).rejects.toEqual(new GoogleError(0));
  });
});

const CONSOLE = "https://console.example.test";
const APPT_ID = "a1000000-0000-4000-8000-0000000042a1";
const DEAL = { id: "d1000000-0000-4000-8000-0000000042d1", address: "1 Fixture Way, Belmont", status: "active" as const, ratification_date: "2026-11-02", days_to_close: 30, rent_back_days: 3 };

describe("the events we build", () => {
  it("an appointment is a timed event in California time, daylight saving included, titled with whose it is", () => {
    const summer = appointmentEvent({ id: APPT_ID, consoleUrl: CONSOLE, fields: { title: "Final walkthrough", date: "2026-07-14", start: "15:00", minutes: 45, location: "1 Fixture Way, Belmont", with: "Dana" } })!;
    expect(summer.sourceKey).toBe(`appt:${APPT_ID}`);
    expect(summer.body.start).toEqual({ dateTime: "2026-07-14T22:00:00.000Z", timeZone: "America/Los_Angeles" });
    expect(summer.body.end).toEqual({ dateTime: "2026-07-14T22:45:00.000Z", timeZone: "America/Los_Angeles" });
    const winter = appointmentEvent({ id: APPT_ID, consoleUrl: CONSOLE, fields: { title: "Walkthrough", date: "2026-11-17", start: "09:30", minutes: 60, location: "", with: "" } })!;
    expect(winter.body.start).toEqual({ dateTime: "2026-11-17T17:30:00.000Z", timeZone: "America/Los_Angeles" });
    expect(winter.body).not.toHaveProperty("location");
    // "default": the team the calendar is shared with sees the details.
    expect(summer.body).toMatchObject({ visibility: "default", summary: "Final walkthrough", extendedProperties: { private: { vabratoKey: `appt:${APPT_ID}` } } });
    const owned = appointmentEvent({ id: APPT_ID, consoleUrl: CONSOLE, who: " Avery Example ", fields: { title: "Final walkthrough", date: "2026-07-14", start: "15:00", minutes: 45, location: "", with: "" } })!;
    expect(owned.body.summary).toBe("Final walkthrough · Avery Example");
    expect(summer.body.description).toContain(`${CONSOLE}/appointments/${APPT_ID}`);
    expect(summer.body.description).toContain("Added by the Vabrato console.");
    expect(summer.body).not.toHaveProperty("attendees");
  });

  it("refuses an appointment with bad fields", () => {
    const f = { title: "x", date: "2026-11-17", start: "09:30", minutes: 60, location: "", with: "" };
    expect(appointmentEvent({ id: APPT_ID, consoleUrl: CONSOLE, fields: { ...f, date: "17/11/2026" } })).toBeNull();
    expect(appointmentEvent({ id: APPT_ID, consoleUrl: CONSOLE, fields: { ...f, minutes: 0 } })).toBeNull();
  });

  it("a deal's key dates: contingency removals, close of escrow (never a weekend or holiday) and the rent-back end", () => {
    const ev = keyDateEvents(DEAL, [{ kind: "property_condition", due_date: "2026-11-10" }, { kind: "financing", due_date: null }], CONSOLE);
    expect(ev.map((e) => [e.sourceKey, e.body.summary, e.body.start])).toEqual([
      [`deal:${DEAL.id}:cr:property_condition`, "Property-condition contingency removal · 1 Fixture Way, Belmont", { date: "2026-11-10" }],
      // 2026-11-02 + 30 = Wed 2 Dec 2026, a business day.
      [`deal:${DEAL.id}:coe`, "Close of escrow · 1 Fixture Way, Belmont", { date: "2026-12-02" }],
      [`deal:${DEAL.id}:rentback`, "Rent-back ends · 1 Fixture Way, Belmont", { date: "2026-12-05" }],
    ]);
    expect(ev[1]!.body.end).toEqual({ date: "2026-12-03" });
    expect(ev.every((e) => e.body.transparency === "transparent" && e.body.visibility === "default")).toBe(true);
    expect(JSON.stringify(ev)).not.toMatch(/\$|price|wire|seller/i);
    const agent = keyDateEvents({ ...DEAL, who: "Avery Example" }, [], CONSOLE);
    expect(agent.map((e) => e.body.summary)).toEqual(["Close of escrow · 1 Fixture Way, Belmont · Avery Example", "Rent-back ends · 1 Fixture Way, Belmont · Avery Example"]);
  });

  it("close of escrow rolls off Thanksgiving; a cancelled deal has no dates; a closed deal keeps them", () => {
    // 2026-10-27 + 30 = Thu 26 Nov 2026 (Thanksgiving) → Fri 27 Nov.
    const coe = keyDateEvents({ ...DEAL, ratification_date: "2026-10-27", rent_back_days: 0 }, [], CONSOLE);
    expect(coe.map((e) => e.body.start)).toEqual([{ date: "2026-11-27" }]);
    expect(keyDateEvents({ ...DEAL, status: "cancelled" }, [], CONSOLE)).toEqual([]);
    expect(keyDateEvents({ ...DEAL, status: "closed" }, [], CONSOLE)).toHaveLength(2);
  });

  it("the hash changes with the content, not the key order", () => {
    const a = appointmentEvent({ id: APPT_ID, consoleUrl: CONSOLE, fields: { title: "A", date: "2026-11-17", start: "09:30", minutes: 60, location: "", with: "" } })!;
    const reordered = JSON.parse(JSON.stringify(a.body, Object.keys(a.body).sort().reverse()));
    expect(eventHash({ ...reordered, start: a.body.start, end: a.body.end, reminders: a.body.reminders, extendedProperties: a.body.extendedProperties })).toBe(eventHash(a.body));
    expect(eventHash({ ...a.body, summary: "B" })).not.toBe(eventHash(a.body));
    expect(eventHash(a.body)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("the sync", () => {
  const appt = (title: string) => appointmentEvent({ id: APPT_ID, consoleUrl: CONSOLE, fields: { title, date: "2026-11-17", start: "09:30", minutes: 60, location: "", with: "" } })!;

  async function connected(email = "agent@example.test") {
    const g = createFakeGoogle({ email });
    const f = fakeFetch(g);
    const { verifier, challenge } = newPkce();
    const t = await exchangeCode(setupOf(), { code: await consent(g, challenge), verifier, redirectUri: REDIRECT }, f);
    const calendarId = await createCalendar(setupOf(), t.accessToken, { name: "Vabrato", timeZone: "America/Los_Angeles", description: "Fictional" }, f);
    return { g, f, token: t.accessToken, calendarId, api: calendarApi(setupOf(), t.accessToken, calendarId, f) };
  }

  it("makes its own calendar and puts events only there", async () => {
    const { g, api, calendarId, token, f } = await connected();
    expect(g.calendars()).toEqual([{ id: calendarId, account: "agent@example.test", summary: "Vabrato", timeZone: "America/Los_Angeles" }]);
    await runSync(planSync([appt("A")], []), api);
    expect(g.events().map((e) => e.calendarId)).toEqual([calendarId]);
    expect(await calendarExists(setupOf(), token, calendarId, f)).toBe(true);
    // The person's main calendar is out of reach with this access.
    await expect(calendarApi(setupOf(), token, "primary", f).create(appt("X").body)).rejects.toBeInstanceOf(CalendarGoneError);
  });

  it("a calendar the owner deleted in Google is noticed, and the run stops", async () => {
    const { g, api, calendarId, token, f } = await connected();
    const first = await runSync(planSync([appt("A")], []), api);
    g.deleteCalendar(calendarId);
    expect(await calendarExists(setupOf(), token, calendarId, f)).toBe(false);
    const again = await runSync(planSync([appt("A"), ...keyDateEvents(DEAL, [], CONSOLE)], first.saved), api);
    expect(again).toMatchObject({ calendarGone: true, saved: [], failed: 0 });
  });

  it("making a calendar needs the calendar permission", async () => {
    const g = createFakeGoogle();
    const f = fakeFetch(g);
    const { verifier, challenge } = newPkce();
    const res = await g.handle(new Request(consentUrl(setupOf(), { redirectUri: REDIRECT, state: "st", challenge, scopes: [DRIVE_SCOPE] })));
    const code = new URL(res.headers.get("location")!).searchParams.get("code")!;
    const t = await exchangeCode(setupOf(), { code, verifier, redirectUri: REDIRECT }, f);
    await expect(createCalendar(setupOf(), t.accessToken, { name: "Vabrato", timeZone: "America/Los_Angeles", description: "x" }, f)).rejects.toEqual(new GoogleError(403));
    expect(g.calendars()).toEqual([]);
  });

  it("creates, then changes nothing on a second run, then updates and removes", async () => {
    const { g, api } = await connected();
    const desired: EventSpec[] = [appt("Walkthrough"), ...keyDateEvents(DEAL, [], CONSOLE)];
    const first = await runSync(planSync(desired, []), api);
    expect(first).toMatchObject({ failed: 0, capped: false, reconnect: false, removed: [] });
    expect(first.saved).toHaveLength(3);
    expect(g.events()).toHaveLength(3);
    expect(planSync(desired, first.saved)).toEqual({ create: [], update: [], remove: [] });

    const next = [appt("Walkthrough, moved"), ...keyDateEvents({ ...DEAL, rent_back_days: 0 }, [], CONSOLE)];
    const plan = planSync(next, first.saved);
    expect([plan.create.length, plan.update.length, plan.remove.length]).toEqual([0, 1, 1]);
    const second = await runSync(plan, api);
    expect(second.removed).toEqual([`deal:${DEAL.id}:rentback`]);
    expect(g.events().map((e) => e.body.summary).sort()).toEqual(["Close of escrow · 1 Fixture Way, Belmont", "Walkthrough, moved"]);
  });

  it("an event the person deleted in Google is made again on update; removing one already gone is fine", async () => {
    const { g, api } = await connected();
    const first = await runSync(planSync([appt("A")], []), api);
    await Promise.all(g.events().map((e) => g.handle(new Request(`http://fake-google.test/__fake/delete-event?id=${e.id}`, { method: "POST" }))));
    const again = await runSync(planSync([appt("B")], first.saved), api);
    expect(again.failed).toBe(0);
    expect(again.saved[0]!.google_event_id).not.toBe(first.saved[0]!.google_event_id);
    const gone = await runSync(planSync([], [{ source_key: "appt:x", google_event_id: "evt-missing", content_hash: "a".repeat(64) }]), api);
    expect(gone).toMatchObject({ removed: ["appt:x"], failed: 0 });
  });

  it("stops at the cap and says so", async () => {
    const { api } = await connected();
    const many = Array.from({ length: MAX_CHANGES_PER_SYNC + 5 }, (_, i) =>
      appointmentEvent({ id: `a1000000-0000-4000-8000-${String(i).padStart(12, "0")}`, consoleUrl: CONSOLE, fields: { title: `A${i}`, date: "2026-11-17", start: "09:30", minutes: 30, location: "", with: "" } })!,
    );
    const out = await runSync(planSync(many, []), api);
    expect(out.capped).toBe(true);
    expect(out.saved).toHaveLength(MAX_CHANGES_PER_SYNC);
  });

  it("counts Google failures and stops when the access was revoked", async () => {
    const { g, api } = await connected();
    g.failNext(1, 503);
    const out = await runSync(planSync([appt("A"), ...keyDateEvents(DEAL, [], CONSOLE)], []), api);
    expect(out).toMatchObject({ failed: 1, reconnect: false });
    expect(out.saved).toHaveLength(2);
    g.revokeAll();
    const after = await runSync(planSync([appt("B")], out.saved), api);
    expect(after).toMatchObject({ reconnect: true, saved: [] });
  });

  it("one person's events can't be changed with another's access", async () => {
    const a = await connected("one@example.test");
    const first = await runSync(planSync([appt("A")], []), a.api);
    const { verifier, challenge } = newPkce();
    a.g.setAccount("two@example.test");
    const t = await exchangeCode(setupOf(), { code: await consent(a.g, challenge), verifier, redirectUri: REDIRECT }, a.f);
    const other = calendarApi(setupOf(), t.accessToken, a.calendarId, a.f);
    expect(await other.update(first.saved[0]!.google_event_id, appt("Hijack").body)).toBe("gone");
    expect(a.g.events("one@example.test")[0]!.body.summary).toBe("A");
  });
});

describe("per-deal calendars (0049): sharing, renaming, deleting, task colors", () => {
  async function owner(scopes: readonly string[]) {
    const g = createFakeGoogle({ email: "owner@example.test" });
    const f = fakeFetch(g);
    const s = setupOf();
    const { verifier, challenge } = newPkce();
    const res = await g.handle(new Request(consentUrl(s, { redirectUri: REDIRECT, state: "st", challenge, scopes, includeGranted: false })));
    const code = new URL(res.headers.get("location")!).searchParams.get("code")!;
    const t = await exchangeCode(s, { code, verifier, redirectUri: REDIRECT }, f);
    const calendarId = await createCalendar(s, t.accessToken, { name: "1 Example Lane", timeZone: "America/Los_Angeles", description: "x" }, f);
    return { g, f, s, access: t.accessToken, calendarId, scopes: t.scopes };
  }

  it("asks for the sharing permission only when told to, and never for anything wider", () => {
    const { challenge } = newPkce();
    const scope = (scopes?: readonly string[]) => new URL(consentUrl(setupOf(), { redirectUri: REDIRECT, state: "st", challenge, scopes })).searchParams.get("scope")!.split(" ");
    expect(scope(TEAM_CALENDAR_SCOPES)).toEqual(["openid", "email", CALENDAR_SCOPE, CALENDAR_ACL_SCOPE]);
    expect(scope()).not.toContain(CALENDAR_ACL_SCOPE);
    expect(scope(["https://www.googleapis.com/auth/calendar", CALENDAR_SCOPE])).toEqual(["openid", "email", CALENDAR_SCOPE]);
  });

  it("shares with the team as writers, with Google's email to add the calendar, and takes it away again", async () => {
    const { g, f: base, s, access, calendarId } = await owner(TEAM_CALENDAR_SCOPES);
    const urls: string[] = [];
    const f: typeof base = (input, init) => (urls.push(String(input instanceof Request ? input.url : input)), base(input, init));
    const share = calendarSharing(s, access, calendarId, f);
    await share.share("agent@example.test");
    await share.share("va@example.test");
    expect(g.sharing(calendarId)).toEqual({ "agent@example.test": "writer", "va@example.test": "writer" });
    // Google's email carries the link that adds the calendar to their list.
    expect(urls.filter((u) => u.includes("/acl?")).every((u) => u.includes("sendNotifications=true"))).toBe(true);
    await share.unshare("va@example.test");
    await share.unshare("nobody@example.test"); // already gone counts as done
    expect(g.sharing(calendarId)).toEqual({ "agent@example.test": "writer" });
  });

  it("can't share without the sharing permission", async () => {
    const { f, s, access, calendarId } = await owner([CALENDAR_SCOPE]);
    await expect(calendarSharing(s, access, calendarId, f).share("agent@example.test")).rejects.toThrow(GoogleError);
  });

  it("renames and deletes only calendars it made; a deleted one counts as gone", async () => {
    const { g, f, s, access, calendarId } = await owner(TEAM_CALENDAR_SCOPES);
    await renameCalendar(s, access, calendarId, "1 Example Lane (corrected)", f);
    expect(g.calendars()[0]!.summary).toBe("1 Example Lane (corrected)");
    await deleteCalendar(s, access, calendarId, f);
    expect(g.calendars()).toEqual([]);
    await deleteCalendar(s, access, calendarId, f); // already gone
    await expect(renameCalendar(s, access, calendarId, "x", f)).rejects.toThrow(CalendarGoneError);
    await deleteCalendar(s, access, "primary", f); // not ours: nothing happens
  });

  it("puts a task on its due date, Graphite when done, and back to the calendar's color when not", async () => {
    const { g, f, s, access, calendarId } = await owner(TEAM_CALENDAR_SCOPES);
    const deal = { id: "d1000000-0000-4000-8000-000000000001", address: "1 Example Lane" };
    const open = taskEvent({ id: "71000000-0000-4000-8000-000000000001", title: "Order NHD report", owner: "VA", due_date: "2026-11-10", done: false }, deal, CONSOLE)!;
    expect(open.body).toMatchObject({ summary: "Order NHD report · VA", start: { date: "2026-11-10" }, end: { date: "2026-11-11" }, colorId: null });
    const api = calendarApi(s, access, calendarId, f);
    const id = await api.create(open.body);
    const done = taskEvent({ id: "71000000-0000-4000-8000-000000000001", title: "Order NHD report", owner: "VA", due_date: "2026-11-10", done: true }, deal, CONSOLE)!;
    expect(eventHash(done.body)).not.toBe(eventHash(open.body));
    await api.update(id, done.body);
    expect(g.events()[0]!.body.colorId).toBe(DONE_COLOR_ID);
    await api.update(id, open.body);
    expect(g.events()[0]!.body.colorId).toBeNull();
    expect(taskEvent({ id: "x", title: "", owner: "VA", due_date: "2026-11-10", done: false }, deal, CONSOLE)).toBeNull();
    expect(JSON.stringify(done.body)).not.toMatch(/seller|wire|price|\$/i);
  });

  it("adds the acceptance date to a deal's own calendar only when asked", () => {
    expect(keyDateEvents(DEAL, [], CONSOLE).map((e) => e.sourceKey)).not.toContain(`deal:${DEAL.id}:accept`);
    expect(keyDateEvents(DEAL, [], CONSOLE, { acceptance: true })[0]).toMatchObject({ sourceKey: `deal:${DEAL.id}:accept`, body: { start: { date: DEAL.ratification_date } } });
  });
});

describe("reading changes back from Google (PR 1c)", () => {
  it("reads an all-day event, a timed one in California time, Graphite and a deleted one", () => {
    expect(readGoogleEvent({ id: "e", start: { date: "2026-11-10" }, end: { date: "2026-11-11" }, colorId: DONE_COLOR_ID })).toEqual({ deleted: false, date: "2026-11-10", time: null, minutes: null, done: true });
    // 03:30 UTC on Nov 21 is 7:30 pm on Nov 20 in California.
    expect(readGoogleEvent({ id: "e", start: { dateTime: "2026-11-21T03:30:00Z" }, end: { dateTime: "2026-11-21T04:15:00Z" } })).toEqual({ deleted: false, date: "2026-11-20", time: "19:30", minutes: 45, done: false });
    expect(readGoogleEvent({ id: "e", status: "cancelled" })).toMatchObject({ deleted: true, date: null });
    expect(readGoogleEvent({ id: "e" })).toMatchObject({ deleted: false, date: null });
  });

  it("an event still matches what we wrote unless its title, place, description, times or color changed", () => {
    const deal = { id: "d1000000-0000-4000-8000-000000000001", address: "1 Example Lane" };
    const spec = taskEvent({ id: "71000000-0000-4000-8000-000000000001", title: "Order NHD report", owner: "VA", due_date: "2026-11-10", done: false }, deal, CONSOLE)!;
    const g = { id: "e", summary: spec.body.summary, description: spec.body.description, start: { date: "2026-11-10" }, end: { date: "2026-11-11" } };
    expect(matchesSpec(g, spec.body)).toBe(true);
    expect(matchesSpec({ ...g, summary: "Renamed" }, spec.body)).toBe(false);
    expect(matchesSpec({ ...g, location: "Somewhere" }, spec.body)).toBe(false);
    expect(matchesSpec({ ...g, description: "Typed in Google" }, spec.body)).toBe(false);
    expect(matchesSpec({ ...g, start: { date: "2026-11-12" } }, spec.body)).toBe(false);
    expect(matchesSpec({ ...g, colorId: DONE_COLOR_ID }, spec.body)).toBe(false);
    const appt = appointmentEvent({ id: "a1000000-0000-4000-8000-000000000001", consoleUrl: CONSOLE, fields: { title: "Showing", date: "2026-11-20", start: "10:00", minutes: 30, location: "", with: "" } })!;
    const start = (appt.body.start as { dateTime: string }).dateTime;
    const end = (appt.body.end as { dateTime: string }).dateTime;
    expect(matchesSpec({ id: "e", summary: "Showing", description: appt.body.description, start: { dateTime: start.replace(".000Z", "Z") }, end: { dateTime: end } }, appt.body)).toBe(true);
  });

  it("a renamed task shows its own name; notes go first in an appointment's description (0051)", () => {
    const deal = { id: "d1000000-0000-4000-8000-000000000001", address: "1 Example Lane" };
    const t = { id: "71000000-0000-4000-8000-000000000001", title: "Order NHD report", owner: "VA", due_date: "2026-11-10", done: false };
    expect(taskEvent(t, deal, CONSOLE)!.body.summary).toBe("Order NHD report · VA");
    expect(taskEvent({ ...t, display_title: "Order the hazard report" }, deal, CONSOLE)!.body.summary).toBe("Order the hazard report · VA");
    expect(taskEvent({ ...t, display_title: "  " }, deal, CONSOLE)!.body.summary).toBe("Order NHD report · VA");
    expect(taskName({ title: "A", display_title: null })).toBe("A");
    const fields = { title: "Showing", date: "2026-11-20", start: "10:00", minutes: 30, location: "1 Example Lane", with: "Dana" };
    const plain = appointmentEvent({ id: "a1000000-0000-4000-8000-000000000001", consoleUrl: CONSOLE, fields })!;
    expect(plain.body.description).toBe(`With Dana.\nOpen in the console: ${CONSOLE}/appointments/a1000000-0000-4000-8000-000000000001\nAdded by the Vabrato console.`);
    const noted = appointmentEvent({ id: "a1000000-0000-4000-8000-000000000001", consoleUrl: CONSOLE, fields: { ...fields, notes: "Park on the street.\nBring flyers." } })!;
    expect(noted.body.description!.startsWith("Park on the street.\nBring flyers.\n\nWith Dana.")).toBe(true);
    expect(notesFromDescription(noted.body.description)).toBe("Park on the street.\nBring flyers.");
    expect(notesFromDescription(plain.body.description)).toBe("");
  });

  it("reads names and notes typed in Google, without the console's own additions (0051)", () => {
    expect(titleFromSummary("Order the hazard report · VA", "VA")).toBe("Order the hazard report");
    expect(titleFromSummary("Order the hazard report", "VA")).toBe("Order the hazard report");
    expect(titleFromSummary("  Final   walk · Mark Fixture ", "Mark Fixture")).toBe("Final walk");
    expect(titleFromSummary(" · VA", "VA")).toBeNull();
    expect(titleFromSummary("", null)).toBeNull();
    // Google Calendar's editor saves HTML.
    expect(plainText("Park <b>on the street</b>.<br>Bring flyers &amp; signs.<br><br><a href=\"https://x.test\">Open in the console: https://x.test</a>")).toBe("Park on the street.\nBring flyers & signs.\n\nOpen in the console: https://x.test");
    expect(notesFromDescription("Park on the street.<br><br>With Dana.<br>Open in the console: https://x.test/appointments/1<br>Added by the Vabrato console.")).toBe("Park on the street.");
    // Someone deleted our lines: everything left is notes, "With" only counts above the link.
    expect(notesFromDescription("With the lender, call first.")).toBe("With the lender, call first.");
    expect(notesFromDescription(undefined)).toBe("");
  });

  it("lists changes since a sync token, deleted ones included, and asks for a full read when the token expires", async () => {
    const g = createFakeGoogle({ email: "owner@example.test" });
    const f = fakeFetch(g);
    const s = setupOf();
    const { verifier, challenge } = newPkce();
    const res = await g.handle(new Request(consentUrl(s, { redirectUri: REDIRECT, state: "st", challenge, scopes: TEAM_CALENDAR_SCOPES, includeGranted: false })));
    const t = await exchangeCode(s, { code: new URL(res.headers.get("location")!).searchParams.get("code")!, verifier, redirectUri: REDIRECT }, f);
    const cal = await createCalendar(s, t.accessToken, { name: "x", timeZone: "America/Los_Angeles", description: "x" }, f);
    const api = calendarApi(s, t.accessToken, cal, f);
    const ev = (title: string) => appointmentEvent({ id: "a1000000-0000-4000-8000-000000000009", consoleUrl: CONSOLE, fields: { title, date: "2026-11-17", start: "09:30", minutes: 60, location: "", with: "" } })!.body;
    const a = await api.create(ev("A"));
    const b = await api.create(ev("B"));
    const first = await listEventChanges(s, t.accessToken, cal, null, f);
    expect(first.events.map((e) => e.id).sort()).toEqual([a, b].sort());
    expect(first.nextSyncToken).toBeTruthy();
    g.editEvent(a, { summary: "Moved" });
    await api.remove(b);
    const next = await listEventChanges(s, t.accessToken, cal, first.nextSyncToken, f);
    expect(next.events).toEqual([expect.objectContaining({ id: a, summary: "Moved" }), { id: b, status: "cancelled" }]);
    g.expireSyncTokens();
    await expect(listEventChanges(s, t.accessToken, cal, next.nextSyncToken, f)).rejects.toThrow(SyncTokenGoneError);
  });

  it("watches a calendar with a push channel and stops it", async () => {
    const g = createFakeGoogle({ email: "owner@example.test" });
    const f = fakeFetch(g);
    const s = setupOf();
    const { verifier, challenge } = newPkce();
    const res = await g.handle(new Request(consentUrl(s, { redirectUri: REDIRECT, state: "st", challenge, scopes: TEAM_CALENDAR_SCOPES, includeGranted: false })));
    const t = await exchangeCode(s, { code: new URL(res.headers.get("location")!).searchParams.get("code")!, verifier, redirectUri: REDIRECT }, f);
    const cal = await createCalendar(s, t.accessToken, { name: "x", timeZone: "America/Los_Angeles", description: "x" }, f);
    const w = await watchEvents(s, t.accessToken, cal, { id: "chan1", address: "https://console.example.test/api/integrations/google/calendar-push", token: "secret" }, f);
    expect(w.resourceId).toBeTruthy();
    expect(Date.parse(w.expiration!)).toBeGreaterThan(Date.now());
    expect(g.channels()).toEqual([expect.objectContaining({ id: "chan1", token: "secret", calendarId: cal })]);
    await stopChannel(s, t.accessToken, { id: "chan1", resourceId: w.resourceId }, f);
    await stopChannel(s, t.accessToken, { id: "chan1", resourceId: w.resourceId }, f); // already stopped
    expect(g.channels()).toEqual([]);
  });
});
