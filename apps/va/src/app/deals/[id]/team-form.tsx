"use client";

import { useActionState } from "react";
import { btnPrimary, errorCls, inputCls, labelCls, okCls } from "@/components/ui";
import { addDealStaffAction, type FormState } from "@/lib/actions";
import { roleLabel, type StaffOption } from "@/lib/deal-team";

export function TeamForm({ dealId, options }: { dealId: string; options: StaffOption[] }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(addDealStaffAction.bind(null, dealId), { error: null });

  if (!options.length) return <p className="font-body text-body-sm text-muted">Every agent, VA and TC is already on this deal.</p>;

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className={`${labelCls} min-w-52 flex-1`}>
        Add to this deal
        <select name="profile" required defaultValue="" className={`${inputCls} mt-1`}>
          <option value="" disabled>
            Choose an agent, VA or TC
          </option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name} · {roleLabel(o.role)}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Adding…" : "Add to deal"}
      </button>
      <p aria-live="polite" className="w-full">
        {state.error ? (
          <span role="alert" className={errorCls}>
            {state.error}
          </span>
        ) : state.ok ? (
          <span className={okCls}>Added. They&apos;ll see it in their bell and deal list.</span>
        ) : null}
      </p>
    </form>
  );
}
