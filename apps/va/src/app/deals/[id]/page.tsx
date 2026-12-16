import Link from "next/link";
import { notFound } from "next/navigation";
import type { Task, TaskPhase } from "@vabrato/db";
import { addDays, computeCoe, contingencyTitle } from "@vabrato/lib";
import { OwnerChip, Panel, WiringBanner, cx, focusLight } from "@vabrato/ui/web";
import { AccessDenied } from "@/components/access-denied";
import { ApprovedDrafts } from "@/components/approved-drafts";
import { DealShell } from "@/components/deal-shell";
import { AppointmentStarter, CallNotesPanel, TodoList } from "@/components/calls";
import { DraftPanel } from "@/components/draft-panel";
import { linkAction, linkDanger, mutedCls } from "@/components/ui";
import { removeDealStaffAction, removeMemberAction, toggleTaskAction } from "@/lib/actions";
import { addableStaff, roleLabel } from "@/lib/deal-team";
import { dueState, fmtShort } from "@/lib/dates";
import { draftsFor } from "@/lib/draft-data";
import { appointmentsFor, todosFor } from "@/lib/todos";
import { DRAFT_KINDS } from "@/lib/draft-kinds";
import { getDealWithProgress } from "@/lib/queries";
import { requireSignIn } from "@/lib/staff";
import { supabaseServer } from "@/lib/supabase-server";
import { DatesForm, type KeyDates } from "./dates-form";
import { InviteForm } from "./invite-form";
import { ListingKeyForm } from "./listing-key-form";
import { TaskDate } from "./task-date";
import { TaskRename } from "./task-rename";
import { TeamForm } from "./team-form";

export const metadata = { title: "Deal" };

export const dynamic = "force-dynamic";

const PHASES: { key: TaskPhase; label: string }[] = [
  { key: "after_ratification", label: "After ratification" },
  { key: "closing_week", label: "Closing week" },
  { key: "after_coe", label: "After close of escrow" },
];

const money = (n: number) => `$${Number(n).toLocaleString("en-US")}`;

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile, isStaff } = await requireSignIn();
  if (!isStaff) return <AccessDenied profile={profile} />;

  const result = await getDealWithProgress(id);
  if (!result) notFound();
  const { deal, done, total } = result;

  const supabase = await supabaseServer();
  const [{ data: tasks }, { data: members }, drafts, { data: contingencies }] = await Promise.all([
    supabase.from("tasks").select("*").eq("deal_id", id).order("due_date").order("offset_days"),
    supabase.from("deal_members").select("profile_id, member_role, profiles(email, full_name)").eq("deal_id", id),
    draftsFor(supabase, profile.id, { deal_id: id }, ["escrow_update", "vendor_request", "call_followup", "appointment"]),
    supabase.from("deal_contingencies").select("kind, due_date").eq("deal_id", id).order("due_date"),
  ]);
  // This deal's own Google calendar (0049), once the sync has made it.
  const { data: calendarName } = await supabase.rpc("deal_calendar_name", { p_deal: id });
  // Key dates, editable (0048). A new close of escrow is stored as days to close.
  const coe = computeCoe(deal.ratification_date, deal.days_to_close);
  const keyDates: KeyDates = {
    acceptance: deal.ratification_date,
    coe,
    rentBackEnd: deal.rent_back_days > 0 ? addDays(coe, deal.rent_back_days) : null,
    contingencies: (contingencies ?? []).map((c) => ({ kind: c.kind, label: contingencyTitle(c.kind), due: c.due_date })),
  };
  const datesKey = [keyDates.acceptance, keyDates.coe, keyDates.rentBackEnd, ...keyDates.contingencies.map((c) => c.due)].join("|");
  const [todos, appointments] = await Promise.all([todosFor(supabase, { deal_id: id }), drafts.on.appointment ? appointmentsFor(supabase, profile.id, { deal_id: id }) : Promise.resolve([])]);
  const all = tasks ?? [];
  const sellers = (members ?? []).filter((m) => m.member_role === "seller");
  const team = (members ?? []).filter((m) => m.member_role !== "seller");
  // Deal team (0047): admins and the deal's agent add an agent, VA or TC.
  const canManageTeam = profile.role === "admin" || deal.agent_id === profile.id;
  const [{ data: dealAgent }, { data: staff }] = await Promise.all([
    deal.agent_id
      ? supabase.from("profiles").select("id, full_name, email").eq("id", deal.agent_id).maybeSingle()
      : Promise.resolve({ data: null }),
    canManageTeam
      ? supabase.from("profiles").select("id, full_name, email, role").in("role", ["agent", "va", "tc"])
      : Promise.resolve({ data: [] }),
  ]);
  const addable = addableStaff(staff ?? [], new Set([...team.map((m) => m.profile_id), ...(deal.agent_id ? [deal.agent_id] : [])]));
  const { data: vendors } = drafts.on.vendor_request
    ? await supabase.from("vendors").select("id, name, role, email").order("preferred", { ascending: false }).order("name")
    : { data: [] };
  const showAssistant = drafts.on.escrow_update || drafts.on.vendor_request || drafts.on.call_followup || drafts.on.appointment || drafts.approved.length > 0;
  const sellerEmails = sellers.map((m) => m.profiles?.email ?? "").filter(Boolean);

  return (
    <DealShell profile={profile} deal={deal} done={done} total={total} active="tasks">
      <WiringBanner salePrice={deal.sale_price != null ? money(deal.sale_price) : undefined} />

      <Panel title="Seller access">
        {sellers.length ? (
          <ul className="mb-4 divide-y divide-line">
            {sellers.map((m) => {
              const who = m.profiles?.full_name || m.profiles?.email || "Member";
              return (
                <li key={m.profile_id} className="flex flex-wrap items-center gap-2 py-1 font-body text-body-sm">
                  <span className="min-w-0 flex-1 text-ink">
                    {who} <span className="text-muted">· seller</span>
                  </span>
                  <Link href={`/messages/${m.profile_id}`} className={linkAction}>
                    Messages<span className="sr-only"> with {who}</span>
                  </Link>
                  <form action={removeMemberAction.bind(null, deal.id, m.profile_id)}>
                    <button type="submit" className={linkDanger}>
                      Remove<span className="sr-only"> {who}</span>
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={`${mutedCls} mb-4`}>No seller has portal access yet. Add their email. No invite email is sent; they sign in at vabrato.com/my with this address to see their sale.</p>
        )}
        <InviteForm dealId={deal.id} />
      </Panel>

      <Panel title="Team on this deal">
        <p className={`${mutedCls} mb-3`}>
          Everyone here can open this deal, its tasks and its documents, and upload and share files with the seller. Admins can open every deal.
        </p>
        <ul className="mb-4 divide-y divide-line">
          <li className="flex flex-wrap items-center gap-2 py-1 font-body text-body-sm">
            <span className="min-w-0 flex-1 text-ink">
              {dealAgent ? dealAgent.full_name || dealAgent.email : "No agent set"} <span className="text-muted">· deal&apos;s agent</span>
            </span>
          </li>
          {team.map((m) => {
            const who = m.profiles?.full_name || m.profiles?.email || "Staff member";
            return (
              <li key={m.profile_id} className="flex flex-wrap items-center gap-2 py-1 font-body text-body-sm">
                <span className="min-w-0 flex-1 text-ink">
                  {who} <span className="text-muted">· {roleLabel(m.member_role)}</span>
                </span>
                {canManageTeam && (
                  <form action={removeDealStaffAction.bind(null, deal.id, m.profile_id)}>
                    <button type="submit" className={linkDanger}>
                      Remove<span className="sr-only"> {who} from this deal</span>
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
        {canManageTeam ? (
          <TeamForm dealId={deal.id} options={addable} />
        ) : (
          <p className={mutedCls}>Only an admin or this deal&apos;s agent can add or remove people.</p>
        )}
      </Panel>

      <Panel title="Key dates">
        {calendarName && (
          <p className={`${mutedCls} mb-4`}>
            On Google Calendar as &ldquo;{calendarName}&rdquo;, with every task (dark grey once done). Shared with everyone on staff.
          </p>
        )}
        {deal.status === "cancelled" ? (
          <p className={mutedCls}>This deal is cancelled, so its dates can&apos;t change.</p>
        ) : (
          <DatesForm key={datesKey} dealId={deal.id} dates={keyDates} />
        )}
      </Panel>

      <Panel title="MLS listing">
        <p className={`${mutedCls} mb-4`}>Link this sale to its listing to show the seller weekly views, saves, tour requests and open-house visitors in their portal.</p>
        <ListingKeyForm dealId={deal.id} current={deal.listing_key} />
      </Panel>

      {todos.ready && (
        <Panel title={`Staff to-dos (${todos.todos.length})`}>
          <p className={`${mutedCls} mb-3`}>For staff only: the seller never sees these. The schedule&apos;s tasks below are separate.</p>
          <TodoList target={{ kind: "deal", id: deal.id }} todos={todos.todos} empty="No open to-dos." />
        </Panel>
      )}

      {PHASES.map(({ key, label }) => {
        const set = all.filter((t) => t.phase === key);
        if (!set.length) return null;
        const phaseDone = set.filter((t) => t.done).length;
        return (
          <Panel key={key} title={label} action={<span className="font-body text-caption text-muted">{phaseDone} of {set.length} done</span>}>
            <ul className="divide-y divide-line">
              {set.map((task) => (
                <TaskRow key={task.id} task={task} dealId={deal.id} />
              ))}
            </ul>
          </Panel>
        );
      })}

      {showAssistant && (
        <Panel title="Assistant">
          <div className="space-y-8">
            {drafts.on.escrow_update && (
              <DraftPanel
                heading={DRAFT_KINDS.escrow_update.heading}
                target={{ target: "escrow", dealId: deal.id }}
                initial={drafts.open.escrow_update ?? null}
                emailTo={sellers.map((m) => m.profiles?.email ?? "").filter(Boolean)}
                portal={sellers.length > 0}
                noteLabel="Anything it should mention? (optional)"
                noteHint="It writes from the task list and dates above. For example: the appraisal came in at value. Leave out amounts and bank details."
              />
            )}
            {drafts.on.vendor_request && (
              <DraftPanel
                heading={DRAFT_KINDS.vendor_request.heading}
                target={{ target: "vendor", dealId: deal.id }}
                initial={drafts.open.vendor_request ?? null}
                emailTo={[]}
                portal={false}
                vendors={vendors ?? []}
                noteLabel="What do you need? (required)"
                noteHint="For example: a quote for the section 1 items in the pest report, before March 20. Don't type lockbox codes or how to get in; add those to the email yourself."
              />
            )}
            {drafts.on.call_followup && <CallNotesPanel target={{ kind: "deal", id: deal.id }} initialFollowup={drafts.open.call_followup ?? null} emailTo={sellerEmails} portal={sellers.length > 0} />}
            {drafts.on.appointment && <AppointmentStarter target={{ kind: "deal", id: deal.id }} appointments={appointments} />}
          </div>
          <ApprovedDrafts drafts={drafts.approved} />
        </Panel>
      )}
    </DealShell>
  );
}

const STATE_TEXT: Record<string, string> = { green: "text-green", red: "text-red", amber: "text-gold-ink", muted: "text-muted" };

function TaskRow({ task, dealId }: { task: Task; dealId: string }) {
  const st = dueState(task.due_date, task.done);
  // Its own name if someone renamed it (0051), else the checklist name.
  const name = task.display_title?.trim() || task.title;
  return (
    <li className="flex flex-wrap items-center gap-3 py-1">
      <form action={toggleTaskAction.bind(null, task.id, dealId, !task.done)}>
        <button
          type="submit"
          aria-label={`${task.done ? "Mark not done" : "Mark done"}: ${name}`}
          aria-pressed={task.done}
          className={cx("flex h-11 w-11 items-center justify-center", focusLight)}
        >
          <span aria-hidden="true" className={cx("flex h-5 w-5 items-center justify-center border-2 text-[12px] leading-none", task.done ? "border-navy bg-navy text-white" : "border-muted bg-white")}>
            {task.done ? "✓" : ""}
          </span>
        </button>
      </form>
      <span className={cx("min-w-0 flex-1 font-body text-body-sm", task.done ? "text-muted line-through" : "text-ink")}>{name}</span>
      <OwnerChip owner={task.owner} />
      <span className={cx("w-20 text-right font-body text-caption font-medium", STATE_TEXT[st.tone] ?? "text-muted")}>{st.label}</span>
      <span className="hidden w-24 text-right font-body text-caption text-muted sm:block">{fmtShort(task.due_date)}</span>
      {!task.done && <TaskDate taskId={task.id} dealId={dealId} title={name} due={task.due_date} />}
      <TaskRename taskId={task.id} dealId={dealId} name={name} checklist={task.title} />
    </li>
  );
}
