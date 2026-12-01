"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { Json } from "@vabrato/db";
import { DealDatesError, STAFF_ROLES, getProfile, planDealDates, planTaskDueDate, type DealDatesChange } from "@vabrato/lib";
import { queueSellerEmails } from "@/lib/seller-emails";
import { supabaseServer } from "@/lib/supabase-server";
import { syncTeamCalendar } from "@/lib/team-calendar";

// Changing a deal's dates from the console (calendar plan PR 1a). The rules
// live in packages/lib (planDealDates) so a date moved in Google Calendar
// (PR 1c) follows the same ones. Rows are written with the person's own
// client, so RLS decides who may (staff with access to the deal); then
// record_deal_change() logs it and rings the deal's agent.

export interface DatesFormState {
  error: string | null;
  message?: string;
  ok?: boolean;
}

const Id = z.string().uuid();
const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function staffClient() {
  const supabase = await supabaseServer();
  const me = await getProfile(supabase);
  return me && STAFF_ROLES.includes(me.role) ? supabase : null;
}

/** Reads the form into a change: only fields that differ from what's stored. */
function readChange(form: FormData, current: { ratification: string; coe: string; rentBackEnd: string | null; contingencies: Record<string, string | null> }): DealDatesChange | string {
  const field = (name: string) => {
    const v = String(form.get(name) ?? "").trim();
    return v === "" ? null : v;
  };
  const change: DealDatesChange = {};
  const acceptance = field("acceptance");
  if (!acceptance || !IsoDate.safeParse(acceptance).success) return "Enter the acceptance date.";
  if (acceptance !== current.ratification) change.ratification = acceptance;
  const coe = field("coe");
  if (!coe || !IsoDate.safeParse(coe).success) return "Enter the close of escrow date.";
  if (coe !== current.coe) change.coe = coe;
  for (const [kind, was] of Object.entries(current.contingencies)) {
    const v = field(`cr:${kind}`);
    if (v === null) continue;
    if (!IsoDate.safeParse(v).success) return "One of the removal dates isn't a date.";
    if (v !== was) (change.contingencies ??= {})[kind] = v;
  }
  const rentBack = field("rent_back_end");
  if (rentBack !== null && !IsoDate.safeParse(rentBack).success) return "The rent-back end isn't a date.";
  if (rentBack !== current.rentBackEnd) change.rentBackEnd = rentBack;
  return change;
}

export async function saveDealDatesAction(dealId: string, _prev: DatesFormState, form: FormData): Promise<DatesFormState> {
  if (!Id.safeParse(dealId).success) return { error: "That deal wasn't found." };
  const supabase = await staffClient();
  if (!supabase) return { error: "Staff only." };

  const [{ data: deal }, { data: cons }, { data: tasks }, { data: sellers }] = await Promise.all([
    supabase.from("deals").select("id, address, seller_name, status, ratification_date, days_to_close, rent_back_days, seller_type").eq("id", dealId).maybeSingle(),
    supabase.from("deal_contingencies").select("id, kind, offset_days, due_date").eq("deal_id", dealId),
    supabase.from("tasks").select("id, title, due_date, offset_days, done").eq("deal_id", dealId),
    supabase.from("deal_members").select("profile_id").eq("deal_id", dealId).eq("member_role", "seller"),
  ]);
  if (!deal) return { error: "That deal wasn't found." };
  if (deal.status === "cancelled") return { error: "This deal is cancelled, so its dates can't change." };

  const current = {
    ratification_date: deal.ratification_date,
    days_to_close: deal.days_to_close,
    rent_back_days: deal.rent_back_days,
    seller_type: deal.seller_type,
    contingencies: (cons ?? []).map((c) => ({ kind: c.kind, offset_days: c.offset_days, due_date: c.due_date })),
    tasks: tasks ?? [],
  };
  const before = planDealDates(current, {});
  const change = readChange(form, {
    ratification: deal.ratification_date,
    coe: before.schedule.timeline.coe,
    rentBackEnd: before.schedule.timeline.rentBackEnd,
    contingencies: Object.fromEntries(current.contingencies.map((c) => [c.kind, c.due_date])),
  });
  if (typeof change === "string") return { error: change };

  let plan;
  try {
    plan = planDealDates(current, change);
  } catch (e) {
    if (e instanceof DealDatesError) return { error: e.message };
    return { error: "One of the dates isn't valid." };
  }
  if (!Object.keys(plan.changes).length) return { error: null, ok: true, message: plan.notes.length ? plan.notes.join(" ") : "Nothing changed." };

  // The deal, then its contingencies and open tasks.
  const { data: updated, error: dealError } = await supabase.from("deals").update(plan.deal).eq("id", dealId).select("id");
  if (dealError || !updated?.length) return { error: "Couldn't save the dates. Please try again." };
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
    steps.push(supabase.from("tasks").insert(plan.taskInserts.map((t) => ({ ...t, deal_id: dealId, owner: t.owner, phase: t.phase as "after_coe" }))));
  }
  if (plan.taskDeletes.length) steps.push(supabase.from("tasks").delete().in("id", plan.taskDeletes).eq("done", false));
  const results = await Promise.all(steps);
  const failed = results.find((r) => r.error);

  // The seller's scheduled emails follow the new dates (an active deal only).
  const sendDatesMoved = Boolean(plan.changes.acceptance || plan.changes.coe || plan.changes.rent_back_end);
  const queued = sendDatesMoved && deal.status === "active" ? await queueSellerEmails(supabase, deal, (sellers ?? []).map((s) => s.profile_id), plan.schedule) : { error: null };

  const { error: logError } = await supabase.rpc("record_deal_change", { p_deal: dealId, p_action: "deal_dates_changed", p_detail: { source: "console", changes: plan.changes } as unknown as Json });
  if (logError) console.error("[saveDealDates] log:", logError.message);

  after(() => syncTeamCalendar({ wait: true }));
  revalidatePath(`/deals/${dealId}`);
  revalidatePath(`/deals/${dealId}/calendar`);

  if (failed || queued.error) {
    return { error: "The deal's dates were saved, but some tasks or the seller's emails weren't updated. Reload and check the tasks." };
  }
  return { error: null, ok: true, message: ["Dates saved.", ...plan.notes].join(" ") };
}

/** Moves one task to a new due date (a business day). */
export async function setTaskDueDateAction(taskId: string, dealId: string, date: string): Promise<DatesFormState> {
  if (!Id.safeParse(taskId).success || !Id.safeParse(dealId).success) return { error: "That task wasn't found." };
  if (!IsoDate.safeParse(date).success) return { error: "Pick a date." };
  const supabase = await staffClient();
  if (!supabase) return { error: "Staff only." };
  const [{ data: task }, { data: deal }] = await Promise.all([
    supabase.from("tasks").select("id, title, due_date").eq("id", taskId).eq("deal_id", dealId).maybeSingle(),
    supabase.from("deals").select("ratification_date").eq("id", dealId).maybeSingle(),
  ]);
  if (!task || !deal) return { error: "That task wasn't found." };
  let next;
  try {
    next = planTaskDueDate(deal.ratification_date, date);
  } catch {
    return { error: "Pick a date." };
  }
  if (next.due_date === task.due_date) return { error: null, ok: true, message: next.note ?? "Nothing changed." };
  const { data, error } = await supabase.from("tasks").update({ due_date: next.due_date, offset_days: next.offset_days }).eq("id", taskId).select("id");
  if (error || !data?.length) return { error: "Couldn't move the task. Please try again." };
  const { error: logError } = await supabase.rpc("record_deal_change", {
    p_deal: dealId,
    p_action: "task_date_moved",
    p_detail: { source: "console", task: taskId, title: task.title.slice(0, 120), from: task.due_date, to: next.due_date },
  });
  if (logError) console.error("[setTaskDueDate] log:", logError.message);
  after(() => syncTeamCalendar({ wait: true }));
  revalidatePath(`/deals/${dealId}`);
  return { error: null, ok: true, message: next.note ?? "Moved." };
}
