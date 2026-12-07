import { DealDatesError, planDealDates, type DealDatesChange, type DealDatesPlan, type SupabaseDb } from "@vabrato/lib";
import { queueSellerEmails } from "@/lib/seller-emails";

// Applies a change of a deal's dates (calendar plan PR 1a; used by the console
// form and, since PR 1c, by a date moved in Google Calendar). The rules are
// planDealDates() in packages/lib. With the person's own client RLS decides who
// may; the Google path uses the service client after its own checks. Server only.

export interface DealDatesNow {
  ratification: string;
  coe: string;
  rentBackEnd: string | null;
  contingencies: Record<string, string | null>;
}

export type ApplyResult =
  | { ok: true; plan: DealDatesPlan; changed: boolean; partial: boolean; deal: { address: string; agent_id: string | null } }
  | { ok: false; error: string };

/**
 * Loads the deal, asks `decide` what to change (given today's dates), plans it
 * and writes every row: the deal, its contingencies, open tasks, the seller's
 * scheduled emails. `log` records it (the console uses record_deal_change()).
 */
export async function applyDealDates(
  supabase: SupabaseDb,
  dealId: string,
  decide: (now: DealDatesNow) => DealDatesChange | string,
  log: (detail: { changes: DealDatesPlan["changes"] }) => Promise<void>,
): Promise<ApplyResult> {
  const [{ data: deal }, { data: cons }, { data: tasks }, { data: sellers }] = await Promise.all([
    supabase.from("deals").select("id, address, seller_name, status, agent_id, ratification_date, days_to_close, rent_back_days, seller_type").eq("id", dealId).maybeSingle(),
    supabase.from("deal_contingencies").select("id, kind, offset_days, due_date").eq("deal_id", dealId),
    supabase.from("tasks").select("id, title, due_date, offset_days, done").eq("deal_id", dealId),
    supabase.from("deal_members").select("profile_id").eq("deal_id", dealId).eq("member_role", "seller"),
  ]);
  if (!deal) return { ok: false, error: "That deal wasn't found." };
  if (deal.status === "cancelled") return { ok: false, error: "This deal is cancelled, so its dates can't change." };

  const current = {
    ratification_date: deal.ratification_date,
    days_to_close: deal.days_to_close,
    rent_back_days: deal.rent_back_days,
    seller_type: deal.seller_type,
    contingencies: (cons ?? []).map((c) => ({ kind: c.kind, offset_days: c.offset_days, due_date: c.due_date })),
    tasks: tasks ?? [],
  };
  const before = planDealDates(current, {});
  const change = decide({
    ratification: deal.ratification_date,
    coe: before.schedule.timeline.coe,
    rentBackEnd: before.schedule.timeline.rentBackEnd,
    contingencies: Object.fromEntries(current.contingencies.map((c) => [c.kind, c.due_date])),
  });
  if (typeof change === "string") return { ok: false, error: change };

  let plan: DealDatesPlan;
  try {
    plan = planDealDates(current, change);
  } catch (e) {
    return { ok: false, error: e instanceof DealDatesError ? e.message : "One of the dates isn't valid." };
  }
  const info = { address: deal.address, agent_id: deal.agent_id };
  if (!Object.keys(plan.changes).length) return { ok: true, plan, changed: false, partial: false, deal: info };

  const { data: updated, error: dealError } = await supabase.from("deals").update(plan.deal).eq("id", dealId).select("id");
  if (dealError || !updated?.length) return { ok: false, error: "Couldn't save the dates. Please try again." };
  const byKind = new Map((cons ?? []).map((c) => [c.kind, c]));
  const steps: PromiseLike<{ error: { message: string } | null }>[] = [];
  for (const c of plan.contingencies) {
    const was = byKind.get(c.kind);
    if (was && (was.due_date !== c.due_date || was.offset_days !== c.offset_days)) {
      steps.push(supabase.from("deal_contingencies").update({ due_date: c.due_date, offset_days: c.offset_days }).eq("id", was.id));
    }
  }
  for (const u of plan.taskUpdates) steps.push(supabase.from("tasks").update({ due_date: u.due_date, offset_days: u.offset_days }).eq("id", u.id).eq("done", false));
  if (plan.taskInserts.length) {
    steps.push(supabase.from("tasks").insert(plan.taskInserts.map((t) => ({ ...t, deal_id: dealId, phase: t.phase as "after_coe" }))));
  }
  if (plan.taskDeletes.length) steps.push(supabase.from("tasks").delete().in("id", plan.taskDeletes).eq("done", false));
  const failed = (await Promise.all(steps)).some((r) => r.error);

  // The seller's scheduled emails follow the new dates (an active deal only).
  const sendDatesMoved = Boolean(plan.changes.acceptance || plan.changes.coe || plan.changes.rent_back_end);
  const queued =
    sendDatesMoved && deal.status === "active" ? await queueSellerEmails(supabase, deal, (sellers ?? []).map((s) => s.profile_id), plan.schedule) : { error: null };

  await log({ changes: plan.changes }).catch((e: unknown) => console.error("[applyDealDates] log:", e instanceof Error ? e.message : e));
  return { ok: true, plan, changed: true, partial: failed || Boolean(queued.error), deal: info };
}
