import Link from "next/link";
import { KpiTile, Panel, PanelAction, Pill, PortalBand, StatLinks } from "@vabrato/ui/web";
import { todayISO } from "@vabrato/lib";
import { AccessDenied } from "@/components/access-denied";
import { ConsoleShell } from "@/components/console-shell";
import { TodoList } from "@/components/calls";
import { BriefingPanel } from "@/components/summary-panels";
import { mutedCls } from "@/components/ui";
import { aiFeaturesOn } from "@/lib/ai-flags";
import { loadMissing } from "@/lib/documents";
import { fmtDuration, medianDuration } from "@/lib/leads";
import { requireSignIn } from "@/lib/staff";
import { supabaseServer } from "@/lib/supabase-server";
import { PT, closingSoon, feedRows, needsYouToday, openHousesWithin, waitingThreads, type SyncHealth, type SyncRun } from "@/lib/today";
import { todosForToday } from "@/lib/todos";

export const metadata = { title: "Today" };

// Today (redesign stage 4): the console's home answers "what needs me now".
// The navy band with four linked numbers; Needs you today (overdue to-dos,
// new leads, members waiting on a reply, to-dos due today); Closing soon;
// open houses this week; then missing documents, the MLS feed, automations
// and the 30-day figures. Everything is what this person can see (RLS: all
// leads for the acting lead admin, their own otherwise). With the
// assistant's daily briefing switched on, a briefing written on request.
export const dynamic = "force-dynamic";

const TONE = { green: "text-green", red: "text-red", ink: "text-ink" } as const;

export default async function Today() {
  const { profile, isStaff } = await requireSignIn();
  if (!isStaff) return <AccessDenied profile={profile} />;
  const supabase = await supabaseServer();
  const now = new Date();
  const today = todayISO(now);
  const since30 = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const since24h = new Date(now.getTime() - 86_400_000).toISOString();

  const ai = await aiFeaturesOn(supabase, ["ai_staff_daily_briefing"]);
  const [newLeads, members, tours, replies, unread, events, health, runs, routing, away, mails] = await Promise.all([
    supabase.from("leads").select("id, kind, name, email, created_at", { count: "exact" }).eq("status", "new").order("created_at").limit(20),
    supabase.from("profiles").select("id", { count: "exact", head: true }).in("role", ["buyer", "seller", "both"]),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("kind", "tour").gte("created_at", since30),
    supabase.from("leads").select("created_at, first_reply_at").gte("created_at", since30).not("first_reply_at", "is", null).limit(500),
    // The same read as the frame's Messages badge: unread, sent by the member.
    supabase.from("messages").select("member_id, sender_id, created_at").is("read_at", null).limit(500),
    supabase
      .from("mls_open_houses")
      .select("open_house_key, listing_key, start_time, end_time, mls_listings!inner(is_own_listing, city, data)")
      .eq("mls_listings.is_own_listing", true)
      .gte("start_time", since24h)
      .order("start_time")
      .limit(50),
    supabase.rpc("mls_sync_health"),
    supabase.from("mls_sync_runs").select("kind, status, finished_at, counts").order("started_at", { ascending: false }).limit(20),
    supabase.from("app_settings").select("lead_admin_id, backup_admin_id").maybeSingle(),
    supabase.rpc("lead_admin_away_now"),
    supabase.from("notifications").select("created_at, sent_at").eq("template_key", "staff_new_lead").gte("created_at", since30).limit(500),
  ]);
  const { data: activeDeals } = await supabase
    .from("deals")
    .select("id, address, seller_type, is_test, ratification_date, days_to_close")
    .eq("status", "active")
    .order("ratification_date")
    .limit(100);
  const memberIds = [...new Set((unread.data ?? []).filter((m) => m.sender_id === m.member_id).map((m) => m.member_id))];
  const [missingDocs, todos, people] = await Promise.all([
    loadMissing(supabase, activeDeals ?? []),
    todosForToday(supabase),
    memberIds.length ? supabase.from("profiles").select("id, full_name, email, role").in("id", memberIds) : Promise.resolve({ data: [] as { id: string; full_name: string; email: string; role: string }[] }),
  ]);
  const threads = waitingThreads(unread.data ?? [], new Map((people.data ?? []).map((p) => [p.id, { name: p.full_name?.trim() || p.email, role: p.role }])));
  const needs = needsYouToday({ todos: todos.todos, leads: newLeads.data ?? [], threads, today, now });
  const closing = closingSoon(activeDeals ?? [], today);
  const openHouses = openHousesWithin(
    (events.data ?? []).map((e) => {
      const listing = e.mls_listings as unknown as { city: string | null; data: { UnparsedAddress?: string } | null };
      return { ...e, address: listing.data?.UnparsedAddress ?? listing.city ?? null };
    }),
    now,
  );
  const testDeals = new Set((activeDeals ?? []).filter((d) => d.is_test).map((d) => d.id));
  const medianReply = medianDuration((replies.data ?? []).map((r) => ({ start: r.created_at, end: r.first_reply_at })));
  const medianMail = medianDuration((mails.data ?? []).map((m) => ({ start: m.created_at, end: m.sent_at })));
  const routedTo = routing.data ? (away.data ? (routing.data.backup_admin_id ?? routing.data.lead_admin_id) : (routing.data.lead_admin_id ?? routing.data.backup_admin_id)) : null;
  const { data: routedPerson } = routedTo ? await supabase.from("profiles").select("full_name, email").eq("id", routedTo).maybeSingle() : { data: null };
  const feed = feedRows((health.data?.[0] ?? null) as SyncHealth | null, (runs.data ?? []) as SyncRun[]);
  const emailOn = Boolean(process.env.RESEND_API_KEY);
  const newLeadCount = newLeads.count ?? newLeads.data?.length ?? 0;
  const unreadCount = threads.reduce((n, t) => n + t.count, 0);
  // An overdue or due-today to-do the list had no room for: it heads the to-do panel instead.
  const cutTodos = needs.laterThisWeek.filter((t) => t.overdue || t.due_date === today).length;
  const dateLine = now.toLocaleDateString("en-US", { timeZone: PT, weekday: "short", month: "short", day: "numeric" });

  return (
    <ConsoleShell
      profile={profile}
      current="today"
      title="Today"
      hero={
        <PortalBand eyebrow={`Agent console · ${dateLine}`} title="Today" contained={false}>
          <StatLinks
            tone="dark"
            LinkComponent={Link}
            items={[
              { key: "leads", value: String(newLeadCount), label: "New leads", href: "/leads", highlight: newLeadCount > 0 },
              { key: "messages", value: String(unreadCount), label: "Unread messages", href: "/messages", highlight: unreadCount > 0 },
              { key: "deals", value: String(activeDeals?.length ?? 0), label: "Active deals", href: "/deals" },
              { key: "open-houses", value: String(openHouses.length), label: "Open houses this week", href: "/open-houses" },
            ]}
          />
        </PortalBand>
      }
    >
      {ai.ai_staff_daily_briefing && (
        <Panel title="Your briefing">
          <BriefingPanel />
        </Panel>
      )}

      <Panel title="Needs you today">
        {needs.items.length ? (
          <ul className="divide-y divide-line font-body text-body-sm">
            {needs.items.map((i) => (
              <li key={i.key}>
                <Link href={i.href} className="group flex min-h-[56px] items-center gap-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy">
                  <Pill tone={i.tone} className="flex-none">
                    {i.label}
                  </Pill>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-navy underline-offset-4 group-hover:underline">{i.title}</span>
                    <span className="block text-muted">{i.detail}</span>
                  </span>
                  <span aria-hidden="true" className="flex-none text-muted">
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={mutedCls}>Nothing needs you right now.</p>
        )}
        {needs.more > 0 && (
          <p className={`${mutedCls} mt-3`}>
            {needs.more} more in{" "}
            <Link href="/leads" className="text-navy underline">
              Leads
            </Link>{" "}
            and{" "}
            <Link href="/messages" className="text-navy underline">
              Messages
            </Link>
            {cutTodos > 0 && `, and ${cutTodos} in the to-do list below`}.
          </p>
        )}
      </Panel>

      {todos.ready && needs.laterThisWeek.length > 0 && (
        <Panel title={`${cutTodos > 0 ? "More to-dos" : "Later this week"} (${needs.laterThisWeek.length})`}>
          <p className={`${mutedCls} mb-3`}>
            {cutTodos > 0 ? "Overdue and due today that had no room above, then " : ""}
            {cutTodos > 0 ? "due" : "Due"} in the next 7 days, then undated, on the leads and transactions you work. Staff only.
          </p>
          <TodoList todos={needs.laterThisWeek} showAdd={false} empty="" />
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Closing soon" className="min-w-0" action={<PanelAction href="/deals">All deals</PanelAction>}>
          {closing.length ? (
            <ul className="divide-y divide-line font-body text-body-sm">
              {closing.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                  <span className="flex flex-wrap items-center gap-2">
                    <Link href={d.href} className="inline-flex min-h-[44px] items-center font-medium text-navy underline">
                      {d.address}
                    </Link>
                    {d.isTest && <Pill tone="gold">Test deal</Pill>}
                    {d.late && <Pill tone="red">Late</Pill>}
                  </span>
                  <span className={d.late ? "font-medium text-red" : "text-muted"}>
                    {d.late ? `Close of escrow was ${d.coeText} · ${d.countText}` : d.days === 0 ? `Closes today, ${d.coeText}` : `Closes ${d.coeText} · in ${d.countText}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={mutedCls}>No deals close in the next 14 days.</p>
          )}
        </Panel>

        <Panel title="Open houses this week" className="min-w-0" action={<PanelAction href="/open-houses">Open houses</PanelAction>}>
          {openHouses.length ? (
            <ul className="divide-y divide-line font-body text-body-sm">
              {openHouses.map((o) => (
                <li key={o.key} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3">
                  <span className="font-medium text-ink">{o.title}</span>
                  <span className="text-muted">{o.when}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={mutedCls}>No open houses on our listings in the next 7 days.</p>
          )}
        </Panel>
      </div>

      {missingDocs.length > 0 && (
        <Panel title={`Missing documents (${missingDocs.length} ${missingDocs.length === 1 ? "sale" : "sales"})`}>
          <ul className="divide-y divide-line font-body text-body-sm text-ink">
            {missingDocs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1">
                <span className="flex flex-wrap items-center gap-2">
                  <Link href={`/deals/${d.id}/documents`} className="inline-flex min-h-[44px] items-center font-medium text-navy underline">
                    {d.address}
                  </Link>
                  {testDeals.has(d.id) && <Pill tone="gold">Test deal</Pill>}
                </span>
                <span className="text-muted">
                  {d.missing.length} of {d.total} missing
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="MLS feed" className="min-w-0">
          <dl className="divide-y divide-line font-body text-body-sm">
            {feed.map((r) => (
              <div key={r.label} className="flex flex-wrap justify-between gap-2 py-2">
                <dt className="text-ink">{r.label}</dt>
                <dd className={`font-medium ${TONE[r.tone]}`}>{r.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title="Automations" className="min-w-0">
          <dl className="divide-y divide-line font-body text-body-sm">
            <Row label="Email sending" value={emailOn ? "On" : "Off: RESEND_API_KEY not set"} ok={emailOn} />
            <Row label="Your lead alert emails" value={medianMail === null ? "None sent yet" : `Median ${fmtDuration(medianMail)} to send`} />
            <Row label="Unanswered leads" value="Escalated to the backup after the set time" />
            <Row label="Seller timeline emails" value="Queued when a seller gets access" />
            <Row label="New-listing and price alerts" value="After each MLS sync" />
            <Row label="Open-house sign-in" value="Links per event" />
          </dl>
          <p className={`${mutedCls} mt-4`}>
            {routedPerson ? (
              <>
                New leads go to <strong className="text-ink">{routedPerson.full_name || routedPerson.email}</strong>
                {away.data ? " (lead admin away)" : ""}.{" "}
              </>
            ) : (
              <>
                <strong className="text-red">Lead routing isn&apos;t set up.</strong> New leads stay unassigned until it is.{" "}
              </>
            )}
            <Link href="/leads" className="text-navy underline">
              All leads
            </Link>{" "}
            ·{" "}
            <Link href="/settings" className="text-navy underline">
              Routing settings
            </Link>
          </p>
          <p className={`${mutedCls} mt-2`}>
            Clients message you from their portal; see <Link href="/messages" className="text-navy underline">Messages</Link>.
          </p>
        </Panel>
      </div>

      <section aria-labelledby="last-30-days" className="space-y-3">
        <h2 id="last-30-days" className="font-body text-label font-medium uppercase tracking-label text-muted">
          Last 30 days
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiTile value={String(tours.count ?? 0)} label="Tour requests" />
          <KpiTile value={medianReply === null ? "—" : fmtDuration(medianReply)} label="Median first reply" />
          <KpiTile value={String(members.count ?? 0)} label="Members in total" />
        </div>
      </section>
    </ConsoleShell>
  );
}

function Row({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 py-2">
      <dt className="text-ink">{label}</dt>
      <dd className={ok === undefined ? "text-ink" : ok ? "font-medium text-green" : "font-medium text-red"}>{value}</dd>
    </div>
  );
}
