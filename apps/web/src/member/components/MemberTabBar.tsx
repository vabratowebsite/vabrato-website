"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TabBar } from "@vabrato/ui/web";
import { useSignedIn } from "../hooks";
import { navIcon } from "../nav-icons";
import { carriesMemberTabs, publicTabs } from "../public-tabs";
import type { MemberRole } from "../roles";

// The member's five-item bar on /search and /listing/* (redesign stage 1),
// below md only. Search is one of a buyer's five items, so those pages keep
// the bar and Search does not feel like leaving the portal.
//
// Public pages are static and cached, so this is a client island: it asks
// /api/my/nav for the role and the unread count only when the browser holds
// a sign-in cookie and only on those pages. A signed-out visitor makes no
// request and gets no bar. The bar is hidden from tablet width up, so on a
// computer it asks nothing either (redesign stage 5).

interface NavAnswer {
  role: MemberRole | null;
  unreadMessages?: number;
}

async function fetchNav(): Promise<NavAnswer> {
  const res = await fetch("/api/my/nav", { credentials: "same-origin" });
  // Signed out since the page loaded, or a failure: no bar, and no error shown.
  if (!res.ok) return { role: null };
  return (await res.json()) as NavAnswer;
}

/** True below tablet width (where the bar shows). Starts false, so the server and the first paint agree; follows a rotation. */
function usePhoneWidth(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return phone;
}

export function MemberTabBar() {
  const pathname = usePathname() ?? "/";
  const signedIn = useSignedIn();
  const onPage = carriesMemberTabs(pathname);
  const phone = usePhoneWidth();
  const { data } = useQuery({ queryKey: ["my", "nav"], queryFn: fetchNav, enabled: signedIn === true && onPage && phone });
  const tabs = data?.role ? publicTabs(pathname, { role: data.role, unreadMessages: data.unreadMessages ?? 0 }) : null;
  if (!tabs) return null;
  return (
    <>
      {/* Room for the fixed bar, so it never covers the end of the footer. */}
      <div aria-hidden="true" className="h-16 md:hidden" />
      <TabBar items={tabs.map((i) => ({ ...i, icon: navIcon(i.key) }))} label="Portal" LinkComponent={Link} />
    </>
  );
}
