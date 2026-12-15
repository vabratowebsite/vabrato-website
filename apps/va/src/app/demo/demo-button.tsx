"use client";

import { useFormStatus } from "react-dom";
import { btnPrimary } from "@/components/ui";

/** One account's button: shows that the tap landed and can't be tapped twice. */
export function DemoButton({ label, describedBy }: { label: string; describedBy: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-describedby={describedBy} className={`${btnPrimary} w-full`}>
      {pending ? "Signing in…" : label}
    </button>
  );
}
