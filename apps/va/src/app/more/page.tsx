import Link from "next/link";
import { MoreList, cx, focusLight } from "@vabrato/ui/web";
import { AccessDenied } from "@/components/access-denied";
import { ConsoleShell } from "@/components/console-shell";
import { signOutAction } from "@/lib/actions";
import { consoleMenu, signedInAs } from "@/lib/nav";
import { consoleIcon } from "@/lib/nav-icons";
import { requireSignIn } from "@/lib/staff";

export const metadata = { title: "More" };

// "More" (redesign stage 1): the console pages that the five tabs of a phone
// do not reach, then who is signed in and Sign out. It reads nothing of its
// own. On a computer the sidebar already reaches everything; this page still
// works there.
export const dynamic = "force-dynamic";

export default async function MorePage() {
  const { profile, isStaff } = await requireSignIn();
  if (!isStaff) return <AccessDenied profile={profile} />;
  const groups = consoleMenu("more").more.map((g) => ({
    label: g.label,
    items: g.items.map((i) => ({ ...i, icon: consoleIcon(i.key, 20) })),
  }));

  return (
    <ConsoleShell profile={profile} current="more" eyebrow="Menu" title="More">
      <div className="max-w-xl space-y-6">
        <MoreList groups={groups} LinkComponent={Link} />
        <div className="space-y-3 border border-line bg-white p-5 font-body text-body-sm text-ink">
          <p>
            <span className="block text-label uppercase tracking-label text-muted">Signed in as</span>
            {signedInAs(profile.full_name, profile.email, profile.role)}
          </p>
          <form action={signOutAction}>
            <button type="submit" className={cx("min-h-[44px] border border-navy px-5 text-[12px] font-medium uppercase tracking-label text-navy hover:bg-navy hover:text-white", focusLight)}>
              Sign out
            </button>
          </form>
        </div>
      </div>
    </ConsoleShell>
  );
}
