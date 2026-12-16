import Link from "next/link";
import { MoreList } from "@vabrato/ui/web";
import { MemberShell } from "@/member/components/MemberShell";
import { SubmitButton } from "@/member/components/controls";
import { memberNav } from "@/member/nav";
import { memberNavData } from "@/member/nav-data";
import { navIcon } from "@/member/nav-icons";
import { requirePortalMember } from "@/member/session";
import { signOutAction } from "../actions";

export const metadata = { title: "More" };

// "More" (redesign stage 1): every portal page that is not one of the five
// items on the bar, by role and by the same switches the old menu used, then
// Sign out. It reads nothing of its own: the frame's menu data is shared.
export default async function MorePage() {
  const member = await requirePortalMember("/my/more");
  const { opts } = await memberNavData(member, member.role);
  const groups = memberNav(member.role, opts).more.map((g) => ({
    label: g.label,
    items: g.items.map((i) => ({ ...i, icon: navIcon(i.key, 20) })),
  }));

  return (
    <MemberShell member={member} role={member.role} current="more" eyebrow="Menu" title="More">
      <div className="max-w-xl space-y-6">
        <MoreList groups={groups} LinkComponent={Link} />
        <form action={signOutAction}>
          <SubmitButton variant="outline">Sign out</SubmitButton>
        </form>
      </div>
    </MemberShell>
  );
}
