import type { ReactNode } from "react";
import Link from "next/link";
import { AppShell, AvatarLink, BellIcon, EqualHousingIcon, SparkleIcon, cx, focusLight } from "@vabrato/ui/web";
import { BROKER_DISCLOSURE } from "@/lib/org";
import { AgentContactCard } from "./AgentContactCard";
import { MemberQueryProvider } from "./MemberQueryProvider";
import { memberFrame } from "../frame";
import { type PortalPage } from "../nav";
import { memberNavData } from "../nav-data";
import { navIcon } from "../nav-icons";
import { type MemberRole } from "../roles";
import { type Member } from "../session";

// Portal frame for every /my page (redesign stage 1): five items by role in
// a bottom bar on a phone and across the top on a computer, a section row
// where pages belong together, the AI Assistant entry, the bell and the
// avatar, then the agent card (photo and Message, stage 2) and the broker disclosure + Equal Housing line
// that every vabrato.com page carries (S4 review item 2).

export async function MemberShell({
  member,
  role,
  current,
  eyebrow,
  title,
  topRight,
  hero,
  children,
}: {
  member: Member;
  role: MemberRole;
  current: PortalPage;
  eyebrow?: string;
  title: string;
  topRight?: ReactNode;
  /** A page's own header in place of the title block (the seller home's hero). It carries the page's h1. */
  hero?: ReactNode;
  children: ReactNode;
}) {
  const { opts, unseenAlerts, agent, aiTestMode } = await memberNavData(member, role);
  const frame = memberFrame({ role, current, opts, unseenAlerts, name: member.profile.full_name, email: member.profile.email });
  const { askVabrato, bell, avatar } = frame;

  return (
    <>
      <a href="#main" className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:left-4 focus-visible:top-4 focus-visible:z-50 focus-visible:bg-white focus-visible:px-4 focus-visible:py-2 focus-visible:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy">
        Skip to content
      </a>
      <AppShell
        variant="top"
        navLabel="Portal"
        primary={frame.primary.map((i) => ({ ...i, icon: navIcon(i.key) }))}
        sections={frame.sections}
        sectionsLabel={frame.sectionsLabel}
        eyebrow={eyebrow}
        title={title}
        homeHref={frame.homeHref}
        logoSrc="/brand/vabrato-logo.png"
        LinkComponent={Link}
        pageActions={topRight}
        header={hero}
        topRight={
          <>
            {askVabrato && (
              <Link
                href={askVabrato.href}
                aria-label="AI Assistant"
                aria-current={askVabrato.current ? "page" : undefined}
                className={cx("flex min-h-[44px] flex-none items-center gap-1.5 rounded-pill border border-navy px-3 font-body text-body-sm font-medium text-navy hover:bg-navy-50", focusLight)}
              >
                <SparkleIcon size={18} />
                {/* Short wherever the bar is tight: phones, and tablets where the menu shares the bar (md to lg). */}
                <span className="sm:hidden md:inline lg:hidden">AI</span>
                <span className="hidden sm:inline md:hidden lg:inline">AI Assistant</span>
              </Link>
            )}
            {bell && (
              <Link href={bell.href} aria-current={bell.current ? "page" : undefined} className={cx("relative flex h-11 w-11 flex-none items-center justify-center text-navy", focusLight)}>
                <BellIcon size={20} />
                <span className="sr-only">What changed{bell.unseen ? `, ${bell.unseen} new` : ""}</span>
                {bell.unseen > 0 && (
                  <span aria-hidden="true" className="absolute right-0.5 top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-pill bg-gold px-1 text-[11px] font-bold text-ink">
                    {bell.unseen > 99 ? "99+" : bell.unseen}
                  </span>
                )}
              </Link>
            )}
            <AvatarLink initials={avatar.initials} label={avatar.label} href={avatar.href} current={avatar.current} LinkComponent={Link} />
          </>
        }
      >
        <div id="main" tabIndex={-1} className="space-y-6 outline-none">
          {aiTestMode && (
            <p role="note" className="border border-gold bg-gold-50 px-4 py-3 font-body text-body-sm text-gold-ink">
              AI Assistant test mode: use only made-up details. It works on test homes, on your own typed text and uploads and, before launch, on the made-up practice listings.
            </p>
          )}
          <MemberQueryProvider>{children}</MemberQueryProvider>
        </div>
        <footer className="mt-12 space-y-6 border-t border-line pt-6">
          {/* On Messages the card's Message button would lead to the page you are on (redesign stage 5). */}
          <AgentContactCard agent={agent} showMessage={current !== "messages"} />
          <div className="flex flex-wrap items-center gap-3 font-body text-caption text-muted">
            <EqualHousingIcon size={20} />
            <span>{BROKER_DISCLOSURE}</span>
            <span>
              <a href="/privacy" className="inline-flex min-h-[24px] items-center underline">
                Privacy
              </a>{" "}
              ·{" "}
              <a href="/terms" className="inline-flex min-h-[24px] items-center underline">
                Terms
              </a>
            </span>
          </div>
        </footer>
      </AppShell>
    </>
  );
}
