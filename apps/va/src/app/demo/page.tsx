import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DEMO_COOKIE, demoOpensIn } from "@vabrato/lib";
import { Logo } from "@vabrato/ui/web";
import { errorCls, linkAction, mutedCls } from "@/components/ui";
import { demoSignInAction } from "@/lib/demo-actions";
import { demoAccounts, demoService } from "@/lib/demo-sign-in";
import { DemoButton } from "./demo-button";

// Demo sign-in (TEMPORARY: removed before launch, with migration 0052). One
// tap signs this browser in as a demo account. Only a device that opened the
// private link (console Settings, admins) sees this page; everyone else gets
// "page not found", the same as any address the console doesn't have.
//
// No title of its own: Next sends a page's title along with the "not found"
// answer, which would tell a locked device that this page exists.
export const dynamic = "force-dynamic";

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const accounts = await demoAccounts(demoService(), (await cookies()).get(DEMO_COOKIE)?.value);
  if (!accounts) notFound();
  const failed = (await searchParams).error !== undefined;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <Logo />
        <h1 className="font-display text-display-sm uppercase text-navy">Demo sign-in</h1>
        <p className="font-body text-body-sm text-muted">Tap a role to sign in as that demo account. Temporary, for demos only.</p>
      </div>

      <section aria-label="Demo accounts" className="border border-line bg-white p-6">
        {failed && (
          <p role="alert" className={`${errorCls} mb-4`}>
            That sign-in didn&apos;t go through. Try again.
          </p>
        )}
        {accounts.length === 0 ? (
          <p className={mutedCls}>No demo accounts are listed yet.</p>
        ) : (
          <ul className="space-y-4">
            {accounts.map((a) => (
              <li key={a.key}>
                <form action={demoSignInAction}>
                  <input type="hidden" name="account" value={a.key} />
                  <DemoButton label={a.label} describedBy={`opens-${a.key}`} />
                  <p id={`opens-${a.key}`} className={`${mutedCls} mt-1 text-center`}>
                    {demoOpensIn(a.role) === "console" ? "Opens the console" : "Opens the website portal"}
                  </p>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 text-center">
        <Link href="/login" className={linkAction}>
          Back to the usual sign-in
        </Link>
      </p>
    </main>
  );
}
