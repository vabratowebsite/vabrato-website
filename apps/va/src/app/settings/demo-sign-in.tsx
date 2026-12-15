import { z } from "zod";
import { demoOpensIn } from "@vabrato/lib";
import { Panel, Pill } from "@vabrato/ui/web";
import { ActionForm } from "@/components/action-form";
import { mutedCls } from "@/components/ui";
import { turnOffDemoAction } from "@/lib/demo-actions";
import { supabaseServer } from "@/lib/supabase-server";
import { fmtWhen } from "@/lib/today";
import { DemoLinkForm } from "./demo-link-form";

// Settings → Demo sign-in (TEMPORARY: removed before launch, with migration
// 0052), admins only. Whether it is on, the accounts it covers, and the
// private link: create it, replace it, or turn the whole thing off. The
// database checks for an admin again and audits every change.

const Status = z.object({
  on: z.boolean(),
  since: z.string().nullable(),
  accounts: z.array(z.object({ key: z.string(), label: z.string(), role: z.enum(["admin", "agent", "va", "tc", "seller", "buyer", "both"]) })),
});

export async function DemoSignIn() {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("demo_login_status");
  const parsed = error ? null : Status.safeParse(data);
  const status = parsed?.success ? parsed.data : null;

  return (
    <Panel title="Demo sign-in">
      <p className={`${mutedCls} mb-4`}>
        Temporary, for demos. A private link opens a page where one tap signs in as a demo account. Anyone who has the link can sign in as any of them, so share it like a password. This goes away before launch.
      </p>
      {status ? (
        <>
          <p role="status" className="mb-2 flex flex-wrap items-center gap-2 font-body text-body-sm font-medium text-ink">
            {status.on ? <Pill tone="gold">On</Pill> : <Pill>Off</Pill>}
            <span>
              {status.on
                ? `On since ${fmtWhen(status.since)}. A device that opened the link stays unlocked for 30 days.`
                : "There is no demo link, and the demo page shows “page not found”."}
            </span>
          </p>
          <p className="mb-4 font-body text-body-sm text-ink">
            {status.accounts.length > 0
              ? `Signs in as: ${status.accounts.map((a) => `${a.label} (${demoOpensIn(a.role) === "console" ? "console" : "website portal"})`).join(", ")}.`
              : "No demo accounts are listed yet, so the demo page would be empty."}
          </p>
          <DemoLinkForm on={status.on} />
          {status.on && <ActionForm action={turnOffDemoAction} submitLabel="Turn off" pendingLabel="Turning off…" secondary className="mt-4" />}
        </>
      ) : (
        <p role="status" className="font-body text-body-sm font-medium text-ink">
          Not available yet: the database doesn&apos;t have demo sign-in.
        </p>
      )}
    </Panel>
  );
}
