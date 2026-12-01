"use client";

import { useActionState, useState } from "react";
import { btnPrimary, errorCls, inputCls, labelCls, mutedCls, okCls } from "@/components/ui";
import { saveDealDatesAction, type DatesFormState } from "@/lib/deal-date-actions";

export interface KeyDates {
  acceptance: string;
  coe: string;
  rentBackEnd: string | null;
  contingencies: { kind: string; label: string; due: string | null }[];
}

/**
 * The deal's key dates, editable (calendar plan PR 1a). Fields are controlled
 * so a refused save keeps what was typed (React resets uncontrolled forms
 * after a server action). The page keys this form by the stored dates, so
 * after a save it starts again from them.
 */
export function DatesForm({ dealId, dates, disabled }: { dealId: string; dates: KeyDates; disabled?: boolean }) {
  const [state, formAction, pending] = useActionState<DatesFormState, FormData>(saveDealDatesAction.bind(null, dealId), { error: null });
  const [values, setValues] = useState<Record<string, string>>(() => ({
    acceptance: dates.acceptance,
    coe: dates.coe,
    rent_back_end: dates.rentBackEnd ?? "",
    ...Object.fromEntries(dates.contingencies.map((c) => [`cr:${c.kind}`, c.due ?? ""])),
  }));
  const field = (name: string, label: string, hint?: string) => {
    const id = `dates-${name.replace(/[^a-z0-9]/gi, "-")}`;
    return (
      <div key={name}>
        <label htmlFor={id} className={labelCls}>
          {label}
        </label>
        <input
          id={id}
          name={name}
          type="date"
          value={values[name] ?? ""}
          onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
          required={name === "acceptance" || name === "coe"}
          disabled={disabled}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`${inputCls} mt-1`}
        />
        {hint && (
          <p id={`${id}-hint`} className={`${mutedCls} mt-1`}>
            {hint}
          </p>
        )}
      </div>
    );
  };

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {field("acceptance", "Acceptance (ratified)", "Close of escrow and removals keep their day counts from it.")}
        {field("coe", "Close of escrow", "A weekend or holiday moves to the next business day.")}
        {dates.contingencies.map((c) => field(`cr:${c.kind}`, c.label))}
        {field("rent_back_end", "Rent-back ends", "Leave empty for no rent-back.")}
      </div>
      <p className={mutedCls}>
        Saving moves the open tasks that hang off these dates (tasks someone moved by hand stay put), re-dates the seller&apos;s scheduled emails and updates the team calendar.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || disabled} className={btnPrimary}>
          {pending ? "Saving…" : "Save dates"}
        </button>
        {state.error && (
          <p role="alert" className={errorCls}>
            {state.error}
          </p>
        )}
        {!state.error && state.message && (
          <p role="status" className={okCls}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
