"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { Json } from "@vabrato/db";
import { STAFF_ROLES, getProfile, planTaskDueDate, type DealDatesChange } from "@vabrato/lib";
import { applyDealDates, type DealDatesNow } from "@/lib/deal-dates-apply";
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
function readChange(form: FormData, current: DealDatesNow): DealDatesChange | string {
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

  const r = await applyDealDates(
    supabase,
    dealId,
    (now) => readChange(form, now),
    async (detail) => {
      const { error } = await supabase.rpc("record_deal_change", { p_deal: dealId, p_action: "deal_dates_changed", p_detail: { source: "console", ...detail } as unknown as Json });
      if (error) throw new Error(error.message);
    },
  );
  if (!r.ok) return { error: r.error };
  if (!r.changed) return { error: null, ok: true, message: r.plan.notes.length ? r.plan.notes.join(" ") : "Nothing changed." };

  after(() => syncTeamCalendar({ wait: true }));
  revalidatePath(`/deals/${dealId}`);
  revalidatePath(`/deals/${dealId}/calendar`);
  if (r.partial) return { error: "The deal's dates were saved, but some tasks or the seller's emails weren't updated. Reload and check the tasks." };
  return { error: null, ok: true, message: ["Dates saved.", ...r.plan.notes].join(" ") };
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

const TASK_NAME_MAX = 200;

/**
 * Renames one task (0051). The checklist name stays, because the schedule
 * matches tasks to the checklist by it; an empty name goes back to it.
 */
export async function renameTaskAction(taskId: string, dealId: string, name: string): Promise<DatesFormState & { name?: string }> {
  if (!Id.safeParse(taskId).success || !Id.safeParse(dealId).success || typeof name !== "string") return { error: "That task wasn't found." };
  const typed = name.replace(/\s+/g, " ").trim();
  if (typed.length > TASK_NAME_MAX) return { error: `Keep the name under ${TASK_NAME_MAX} characters.` };
  const supabase = await staffClient();
  if (!supabase) return { error: "Staff only." };
  const { data: task } = await supabase.from("tasks").select("id, title, display_title").eq("id", taskId).eq("deal_id", dealId).maybeSingle();
  if (!task) return { error: "That task wasn't found." };
  const next = !typed || typed === task.title.trim() ? null : typed;
  if (next === (task.display_title ?? null)) return { error: null, ok: true, message: "Nothing changed.", name: next ?? task.title };
  const { data, error } = await supabase.from("tasks").update({ display_title: next }).eq("id", taskId).select("id");
  if (error || !data?.length) return { error: "Couldn't rename the task. Please try again." };
  const { error: logError } = await supabase.rpc("record_deal_change", {
    p_deal: dealId,
    p_action: "task_renamed",
    p_detail: { source: "console", task: taskId, from: (task.display_title ?? task.title).slice(0, 200), to: (next ?? task.title).slice(0, 200) },
  });
  if (logError) console.error("[renameTask] log:", logError.message);
  after(() => syncTeamCalendar({ wait: true }));
  revalidatePath(`/deals/${dealId}`);
  revalidatePath(`/deals/${dealId}/calendar`);
  return { error: null, ok: true, message: next ? "Renamed." : "Back to the checklist name.", name: next ?? task.title };
}
