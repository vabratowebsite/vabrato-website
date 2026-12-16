import type { ReactNode } from "react";
import Link from "next/link";
import type { Profile } from "@vabrato/db";
import { AppShell, AvatarLink, SparkleIcon, cx, focusDark, focusLight, initials } from "@vabrato/ui/web";
import { signOutAction } from "@/lib/actions";
import { consoleMenu, consoleSectionLabel, signedInAs, type ConsolePage } from "@/lib/nav";
import { consoleIcon } from "@/lib/nav-icons";
import { NotificationBell } from "./notification-bell";
import { supabaseServer } from "@/lib/supabase-server";

// Agent console frame (redesign stage 1): five tabs in a bottom bar on a
// phone; from tablet width up a navy sidebar with eight rows and the
// signed-in box. A section row joins pages that belong together (Listings,
// Deals, Reports, Website). Every staff page renders inside it; RLS still
// decides what each person sees.

export async function ConsoleShell({
  profile,
  current,
  eyebrow = "Agent console",
  title,
  topRight,
  sections = true,
  hero,
  children,
}: {
  profile: Profile;
  current: ConsolePage | null;
  eyebrow?: string;
  title: string;
  /** The page's own status pill or action: shown beside the title. */
  topRight?: ReactNode;
  /** The section row under the title. A deal page turns it off: it has its own tabs. */
  sections?: boolean;
  /** A page's own header in place of the title block (Today's band, redesign stage 4). It carries the page's h1. */
  hero?: ReactNode;
  children: ReactNode;
}) {
  const [unread, newLeads, syncDown, aiTest] = await Promise.all([unreadMemberMessages(), newLeadCount(), syncIncidentOpen(), aiTestModeForMe()]);
  // Opening Messages marks them read, so its badge is cleared on that page.
  const menu = consoleMenu(current, { unreadMessages: current === "messages" ? 0 : unread, newLeads });
  const who = profile.full_name.trim() || profile.email;
  const footerLink = (href: string, label: string, isCurrent: boolean) => (
    <Link href={href} aria-current={isCurrent ? "page" : undefined} className={cx("flex min-h-[44px] items-center underline underline-offset-4", isCurrent && "font-medium", focusDark)}>
      {label}
    </Link>
  );

  return (
    <>
      <a
        href="#main"
        className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:left-4 focus-visible:top-4 focus-visible:z-50 focus-visible:bg-white focus-visible:px-4 focus-visible:py-2 focus-visible:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy"
      >
        Skip to content
      </a>
      <AppShell
        variant="side"
        navLabel="Console"
        primary={menu.tabs.map((i) => ({ ...i, icon: consoleIcon(i.key) }))}
        desktop={menu.side.map((i) => ({ ...i, icon: consoleIcon(i.key, 20) }))}
        sections={sections ? menu.sections : undefined}
        sectionsLabel={consoleSectionLabel(current)}
        eyebrow={eyebrow}
        title={title}
        homeHref="/"
        logoSrc="/brand/vabrato-logo.png"
        LinkComponent={Link}
        pageActions={topRight}
        header={hero}
        topRight={
          <>
            <Link
              href="/assistant"
              aria-current={current === "assistant" ? "page" : undefined}
              className={cx("flex min-h-[44px] flex-none items-center gap-1.5 rounded-pill border border-navy px-3 font-body text-body-sm font-medium text-navy hover:bg-navy-50", focusLight)}
            >
              <SparkleIcon size={18} />
              Assistant
            </Link>
            <NotificationBell />
            <AvatarLink initials={initials(profile.full_name, profile.email)} label={`My profile, signed in as ${who}`} href="/profile" current={current === "profile"} LinkComponent={Link} />
          </>
        }
        sideFooter={
          <div className="space-y-2">
            <p>
              <span className="block text-[10px] uppercase tracking-wide text-white/75">Signed in as</span>
              {signedInAs(profile.full_name, profile.email, profile.role)}
            </p>
            <div className="flex flex-wrap gap-x-5">
              {footerLink("/profile", "My profile", current === "profile")}
              {footerLink("/settings", "Settings", current === "settings")}
            </div>
            <form action={signOutAction}>
              <button type="submit" className={cx("min-h-[44px] border border-white/70 px-4 text-[11px] font-medium uppercase tracking-label text-white hover:bg-white hover:text-navy", focusDark)}>
                Sign out
              </button>
            </form>
          </div>
        }
      >
        <div id="main" tabIndex={-1} className="space-y-6 outline-none">
          {syncDown && current !== "mls" && (
            <p role="note" className="border border-red/40 bg-red-50 px-4 py-3 font-body text-body-sm text-red">
              The MLS sync is failing or late. Listing changes may not be on the site.{" "}
              <Link href="/mls" className="underline">
                MLS sync
              </Link>
            </p>
          )}
          {aiTest && (
            <p role="note" className="border border-gold bg-gold-50 px-4 py-3 font-body text-body-sm text-gold-ink">
              <strong>AI test mode:</strong> use only fictional data. The assistant works on test deals, on your own typed text and, while every MLS listing is fictional, on listings; real client records never reach it.{" "}
              <Link href="/assistant" className="underline">
                Assistant
              </Link>
            </p>
          )}
          {children}
        </div>
      </AppShell>
    </>
  );
}

/** Member messages waiting for staff (RLS: only threads this person may see). */
async function unreadMemberMessages(): Promise<number> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("messages").select("member_id, sender_id").is("read_at", null).limit(500);
  return (data ?? []).filter((m) => m.sender_id === m.member_id).length;
}

/** New leads this person can see (RLS: all for the acting lead admin, else their own). */
async function newLeadCount(): Promise<number> {
  const supabase = await supabaseServer();
  const { count } = await supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new");
  return count ?? 0;
}

/** True while AI test mode is on and this person is one of its testers (0044). */
async function aiTestModeForMe(): Promise<boolean> {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc("ai_features_available", { p_features: [] });
  return (data as { mode?: string } | null)?.mode === "test";
}

/** True while the feed is live and a sync incident is open (0023). */
async function syncIncidentOpen(): Promise<boolean> {
  const supabase = await supabaseServer();
  const [{ data: st }, { data: s }] = await Promise.all([
    supabase.from("sync_alert_state").select("incident_open").maybeSingle(),
    supabase.from("app_settings").select("mls_sync_live").maybeSingle(),
  ]);
  return Boolean(st?.incident_open && s?.mls_sync_live);
}
